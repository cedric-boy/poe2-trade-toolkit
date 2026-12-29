using System.IO;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Threading;
using Microsoft.Web.WebView2.Core;

namespace PoeLiveMonitor;

public enum LiveState { Off, Connecting, Live, Reconnecting, Lost, Invalid }

/// <summary>One trade page. Watches the page's live-search socket and reports matches.</summary>
public partial class SearchTile : UserControl
{
    static Task<CoreWebView2Environment>? _environment;

    static Task<CoreWebView2Environment> SharedEnvironment() => _environment ??=
        CoreWebView2Environment.CreateAsync(null, Path.Combine(Store.Dir, "WebView2"),
            new CoreWebView2EnvironmentOptions("--disable-background-timer-throttling " +
                "--disable-backgrounding-occluded-windows --disable-renderer-backgrounding"));

    // The site retries a dropped socket after 10-60s. Past this delay the user should know nothing is being watched.
    readonly DispatcherTimer _lostTimer = new() { Interval = TimeSpan.FromSeconds(45) };
    readonly DispatcherTimer _viewedTimer = new() { Interval = TimeSpan.FromSeconds(5) };
    // The page loads the search named in its address from here.
    static readonly Regex LoadSearchPath = new("^/api/[^/]+/search/poe2/[^/]+/[^/]+$");

    static readonly string JumpScript = ReadResource("jump.js");

    string? _socketId;
    bool _expanded, _closed;
    uint _alertTime;

    /// <param name="isPlaceholder">The name was made up by the app, not chosen for this search.</param>
    public SearchTile(string name, string url, bool isPlaceholder)
    {
        InitializeComponent();
        SearchName = name;
        HasPlaceholderName = isPlaceholder;
        Url = url;
        _lostTimer.Tick += (_, _) => { SetState(LiveState.Lost); ConnectionLost?.Invoke(this); };
        _viewedTimer.Tick += (_, _) => { if (UserActedSince(_alertTime)) ClearAlert(); };
        SizeChanged += (_, _) => UpdateZoom();
        Loaded += OnLoaded;
        IsExpanded = false;
        Refresh();
    }

    public string SearchName { get; private set; }
    public bool HasPlaceholderName { get; private set; }
    public string Url { get; private set; }
    public LiveState State { get; private set; }
    public int NewCount { get; private set; }
    public Brush StateBrush => Dot.Fill;

    public event Action<SearchTile>? Hit;
    public event Action<SearchTile>? ConnectionLost;
    public event Action<SearchTile>? Changed;
    public event Action<SearchTile>? SizeToggled;
    public event Action<SearchTile>? SaveRequested;
    public event Action<SearchTile>? CloseRequested;

    public bool IsExpanded
    {
        get => _expanded;
        set
        {
            _expanded = value;
            Header.Cursor = value ? null : Cursors.Hand;
            SizeButton.Content = value ? "\uE73F" : "\uE740";
            SizeButton.ToolTip = value ? "Minimize to tile" : "Expand";
            AutomationProperties.SetName(SizeButton, value ? "Minimize" : "Expand");
            UpdateZoom();
        }
    }

    public void Rename(string name) { SearchName = name; HasPlaceholderName = false; Refresh(); }

    public void FocusPage() => Web.Focus();

    async void OnLoaded(object sender, RoutedEventArgs e)
    {
        Loaded -= OnLoaded;
        try
        {
            await Web.EnsureCoreWebView2Async(await SharedEnvironment());
            if (_closed) return;
            var core = Web.CoreWebView2;
            core.IsMuted = true; // The app plays its own alert; the site's would double it.
            core.PermissionRequested += (_, a) =>
            {
                if (a.PermissionKind == CoreWebView2PermissionKind.Notifications)
                    a.State = CoreWebView2PermissionState.Deny; // Same reason.
            };
            core.SourceChanged += (_, _) => { Url = core.Source; UpdateWanted(); };
            core.NavigationStarting += (_, _) => { _socketId = null; if (State != LiveState.Lost) SetState(LiveState.Off); };
            core.NavigationCompleted += (_, _) => { UpdateZoom(); UpdateWanted(); };
            core.ProcessFailed += OnProcessFailed;

            Listen("Network.responseReceived", OnResponse);
            Listen("Network.webSocketCreated", OnSocketCreated);
            Listen("Network.webSocketFrameReceived", OnSocketFrame);
            Listen("Network.webSocketClosed", OnSocketClosed);
            await core.CallDevToolsProtocolMethodAsync("Network.enable",
                """{"maxTotalBufferSize":1000000,"maxResourceBufferSize":500000}""");
            if (_closed) return;
            core.Navigate(Url);
        }
        catch (Exception ex)
        {
            if (_closed) return; // Closed while starting.
            StatusRun.Text = "Failed to start: " + ex.Message;
            Dot.Fill = Brushes.OrangeRed;
        }
    }

    void Listen(string name, Action<JsonElement> handler) =>
        Web.CoreWebView2.GetDevToolsProtocolEventReceiver(name).DevToolsProtocolEventReceived += (_, a) =>
        {
            using var doc = JsonDocument.Parse(a.ParameterObjectAsJson);
            handler(doc.RootElement);
        };

    /// <summary>Catches the site refusing the search in the address; the page would just show an empty form.</summary>
    void OnResponse(JsonElement e)
    {
        var response = e.GetProperty("response");
        if (!Uri.TryCreate(response.GetProperty("url").GetString(), UriKind.Absolute, out var url)
            || !LoadSearchPath.IsMatch(url.AbsolutePath)) return;
        var status = response.GetProperty("status").GetInt32();
        if (status < 400 || status is 401 or 403) return; // Signed out: the page goes to the login form and back.
        SetState(status is 400 or 404 or 410 or 422 ? LiveState.Invalid : LiveState.Lost);
        ConnectionLost?.Invoke(this);
    }

    void OnSocketCreated(JsonElement e)
    {
        if (e.GetProperty("url").GetString()?.Contains("/live/") != true) return;
        _socketId = e.GetProperty("requestId").GetString();
        if (State is not (LiveState.Lost or LiveState.Invalid)) SetState(LiveState.Connecting);
    }

    void OnSocketFrame(JsonElement e)
    {
        if (e.GetProperty("requestId").GetString() != _socketId) return;
        JsonDocument message;
        try { message = JsonDocument.Parse(e.GetProperty("response").GetProperty("payloadData").GetString() ?? ""); }
        catch (JsonException) { return; }
        using (message)
        {
            var root = message.RootElement;
            if (root.ValueKind != JsonValueKind.Object) return;
            if (root.TryGetProperty("auth", out var auth) && auth.ValueKind == JsonValueKind.True) SetState(LiveState.Live);
            if (root.TryGetProperty("count", out var c) && c.ValueKind == JsonValueKind.Number
                && c.TryGetInt32(out var count) && count > 0)
            {
                SetState(LiveState.Live);
                StartAlert(count);
                Hit?.Invoke(this);
                _ = Web.CoreWebView2.ExecuteScriptAsync(JumpScript);
            }
        }
    }

    static string ReadResource(string name)
    {
        using var reader = new StreamReader(typeof(SearchTile).Assembly.GetManifestResourceStream(name)!);
        return reader.ReadToEnd();
    }

    void OnSocketClosed(JsonElement e)
    {
        if (e.GetProperty("requestId").GetString() != _socketId) return;
        _socketId = null;
        if (State != LiveState.Lost) SetState(LiveState.Reconnecting);
        UpdateWanted();
    }

    /// <summary>The page's address ends in /live while its live search is switched on.</summary>
    void UpdateWanted()
    {
        var wanted = Uri.TryCreate(Url, UriKind.Absolute, out var u) && u.AbsolutePath.EndsWith("/live");
        if (wanted)
        {
            if (State == LiveState.Off) SetState(LiveState.Connecting);
        }
        // Lost stays visible: the site also drops /live when it gives up retrying.
        else if (_socketId == null && State is not (LiveState.Lost or LiveState.Invalid or LiveState.Off)) SetState(LiveState.Off);
    }

    void SetState(LiveState state)
    {
        State = state;
        // Runs on through repeated retries, so only a real connection resets it.
        if (state is LiveState.Connecting or LiveState.Reconnecting) { if (!_lostTimer.IsEnabled) _lostTimer.Start(); }
        else _lostTimer.Stop();
        Refresh();
    }

    void Refresh()
    {
        NameRun.Text = SearchName;
        (StatusRun.Text, Dot.Fill) = State switch
        {
            LiveState.Live => ("Live", Brushes.LimeGreen),
            LiveState.Connecting => ("Connecting…", Brushes.Goldenrod),
            LiveState.Reconnecting => ("Reconnecting…", Brushes.Goldenrod),
            LiveState.Invalid => ("Search not found: check the URL", Brushes.OrangeRed),
            LiveState.Lost => ("Not monitoring: reload or log in", Brushes.OrangeRed),
            _ => ("Live search off", Brushes.Gray),
        };
        Label.ToolTip = $"{SearchName}: {StatusRun.Text}";
        Badge.Content = $"{NewCount} new";
        Badge.Visibility = NewCount > 0 ? Visibility.Visible : Visibility.Collapsed;
        Changed?.Invoke(this);
    }

    void OnProcessFailed(object? sender, CoreWebView2ProcessFailedEventArgs e)
    {
        if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited)
        {
            // The control cannot be revived after this; the search has to be reopened.
            _environment = null;
            _socketId = null;
            SetState(LiveState.Lost);
            StatusRun.Text = "Browser stopped: close and reopen this search";
            ConnectionLost?.Invoke(this);
        }
        else if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited)
            Dispatcher.BeginInvoke(() => { if (!_closed) Web.CoreWebView2?.Reload(); });
    }

    void UpdateZoom()
    {
        if (_closed || Web.CoreWebView2 == null || ActualWidth < 1) return;
        // Shrink the page in a tile so its layout still resembles the full-size one.
        Web.ZoomFactor = IsExpanded ? 1 : Math.Clamp(ActualWidth / 1200, 0.3, 1);
    }

    void StartAlert(int count)
    {
        NewCount += count;
        _alertTime = (uint)Environment.TickCount;
        _viewedTimer.Stop();
        Pulse(FrameBrush, Color.FromRgb(0xFF, 0xC8, 0x3D), Color.FromRgb(0xC2, 0x2F, 0x1E));
        Pulse(HeaderBrush, Color.FromRgb(0x8A, 0x5A, 0x10), Color.FromRgb(0x1E, 0x1B, 0x17));
        Refresh();
    }

    static void Pulse(SolidColorBrush brush, Color from, Color to) =>
        brush.BeginAnimation(SolidColorBrush.ColorProperty, new ColorAnimation(from, to, TimeSpan.FromMilliseconds(420))
        { AutoReverse = true, RepeatBehavior = RepeatBehavior.Forever });

    [StructLayout(LayoutKind.Sequential)]
    struct LastInput { public int Size; public uint Time; }
    [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LastInput info);

    /// <summary>Whether mouse or keyboard were used after the given tick count, so someone is there to see the alert.</summary>
    static bool UserActedSince(uint time)
    {
        var info = new LastInput { Size = Marshal.SizeOf<LastInput>() };
        return !GetLastInputInfo(ref info) || unchecked((int)(info.Time - time)) > 0;
    }

    /// <summary>This tile is in view: let the effect run briefly, then stop it once the user is at the computer.</summary>
    public void MarkViewed()
    {
        if (NewCount > 0) _viewedTimer.Start();
    }

    void ClearAlert()
    {
        _viewedTimer.Stop();
        NewCount = 0;
        FrameBrush.BeginAnimation(SolidColorBrush.ColorProperty, null);
        HeaderBrush.BeginAnimation(SolidColorBrush.ColorProperty, null);
        Refresh();
    }

    public void Close()
    {
        _closed = true;
        _lostTimer.Stop();
        _viewedTimer.Stop();
        Web.Dispose();
    }

    void Header_Click(object sender, MouseButtonEventArgs e) { if (!IsExpanded) SizeToggled?.Invoke(this); }
    void Size_Click(object sender, RoutedEventArgs e) => SizeToggled?.Invoke(this);
    void Save_Click(object sender, RoutedEventArgs e) => SaveRequested?.Invoke(this);
    void Close_Click(object sender, RoutedEventArgs e) => CloseRequested?.Invoke(this);
    void Badge_Click(object sender, RoutedEventArgs e) => ClearAlert();

    void Reload_Click(object sender, RoutedEventArgs e)
    {
        if (Web.CoreWebView2 == null) return;
        SetState(LiveState.Off);
        Web.CoreWebView2.Reload();
    }
}
