using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Shapes;
using Microsoft.Win32;

namespace PoeLiveMonitor;

public partial class MainWindow : Window
{
    const string HomeUrl = "https://pathofexile2.com/trade/search/poe2";
    const int MaxTiles = 10;

    readonly ToastWindow _toasts = new();
    int _untitled;

    public MainWindow()
    {
        InitializeComponent();
        TitleBar.Match(this);
        FrontBox.IsChecked = Store.Data.BringToFront;
        FrontBox.Checked += Front_Changed;
        FrontBox.Unchecked += Front_Changed;
        AutomationProperties.SetName(FrontBox, "Come to front on a match");
        VolumeSlider.Value = Store.Data.Volume;
        VolumeSlider.ValueChanged += (_, e) => Store.Data.Volume = e.NewValue;
        ShowSaved();
        ShowSound();
        ShowTiles();
    }

    IEnumerable<SearchTile> OpenTiles => Tiles.Children.Cast<SearchTile>();

    // ---- Tiles ----

    void New_Click(object s, RoutedEventArgs e)
    {
        // A new search starts expanded because its form has to be filled in.
        if (Open($"Search {_untitled + 1}", HomeUrl, isPlaceholder: true) is not { } tile) return;
        _untitled++;
        Expand(tile);
    }

    void AddUrl_Click(object s, RoutedEventArgs e)
    {
        var suggested = $"Search {_untitled + 1}";
        if (AddUrlDialog.Ask(this, suggested) is not var (name, url)) return;
        if (Open(name, url, isPlaceholder: name == suggested) == null) return;
        if (name == suggested) _untitled++;
        Expand(null);
    }

    SearchTile? Open(string name, string url, bool isPlaceholder = false)
    {
        if (Tiles.Children.Count >= MaxTiles)
        {
            MessageDialog.Show(this, $"All {MaxTiles} search windows are in use. Close one first.");
            return null;
        }
        var tile = new SearchTile(name, url, isPlaceholder);
        tile.SizeToggled += t => Expand(t.IsExpanded ? null : t);
        tile.CloseRequested += Close;
        tile.SaveRequested += SaveSearch;
        tile.Changed += _ => ShowStrip();
        tile.Hit += OnHit;
        tile.ConnectionLost += OnLost;
        Tiles.Children.Add(tile);
        ShowTiles();
        return tile;
    }

    void Close(SearchTile tile)
    {
        if (tile.IsExpanded) Expand(null);
        _toasts.Remove(tile);
        Tiles.Children.Remove(tile);
        tile.Close();
        ShowTiles();
    }

    void Expand(SearchTile? tile)
    {
        foreach (var t in OpenTiles)
            if (t.IsExpanded != (t == tile)) t.IsExpanded = t == tile;
        Tiles.Expanded = tile;
        if (IsActive) tile?.MarkViewed();
        ShowStrip();
    }

    void ShowTiles()
    {
        var count = Tiles.Children.Count;
        CountText.Text = $"{count} of {MaxTiles} windows open";
        NewButton.IsEnabled = AddUrlButton.IsEnabled = count < MaxTiles;
        EmptyText.Visibility = count == 0 ? Visibility.Visible : Visibility.Collapsed;
        ShowStrip();
    }

    void ShowStrip()
    {
        var show = Tiles.Expanded != null && Tiles.Children.Count > 1;
        Strip.Visibility = show ? Visibility.Visible : Visibility.Collapsed;
        Strip.Children.Clear();
        if (!show) return;
        foreach (var tile in OpenTiles)
        {
            var label = tile.NewCount > 0 ? $"{tile.SearchName} ({tile.NewCount} new)" : tile.SearchName;
            var button = new Button
            {
                Margin = new(2),
                Padding = new(9, 4, 9, 4),
                ToolTip = tile.SearchName,
                Content = new StackPanel
                {
                    Orientation = Orientation.Horizontal,
                    Children =
                    {
                        new Ellipse { Width = 8, Height = 8, Fill = tile.StateBrush, Margin = new(0, 0, 6, 0) },
                        new TextBlock { Text = label, MaxWidth = 180, TextTrimming = TextTrimming.CharacterEllipsis },
                    },
                },
            };
            AutomationProperties.SetName(button, "Show " + label);
            if (tile.NewCount > 0) button.Style = (Style)FindResource("Primary");
            else if (tile.IsExpanded) button.Background = (Brush)FindResource("Line");
            button.Click += (_, _) => Expand(tile);
            Strip.Children.Add(button);
        }
    }

    // ---- Alerts ----

    void OnHit(SearchTile tile)
    {
        AlertSound.Hit();
        // Show the match, but do not pull the user away from another one they are only just looking at.
        var busy = IsActive && Tiles.Expanded is SearchTile { NewCount: > 0 } current && current != tile;
        if (!busy && !tile.IsExpanded)
        {
            Expand(tile);
            if (IsActive) tile.FocusPage();
        }
        var body = tile.NewCount == 1 ? "1 new item matches" : $"{tile.NewCount} new items match";
        _toasts.Notify(tile, tile.SearchName, body, () => Reveal(tile));
        if (!IsActive)
        {
            if (Store.Data.BringToFront) RaiseWithoutFocus();
            FlashTaskbar();
        }
        else if (tile.IsExpanded) tile.MarkViewed();
    }

    void OnLost(SearchTile tile)
    {
        AlertSound.Warning();
        var body = tile.State == LiveState.Invalid
            ? "The site does not recognise this search. Check the URL."
            : "This live search is no longer connected.";
        _toasts.Notify(tile, tile.SearchName, body, () => Reveal(tile));
    }

    void Reveal(SearchTile tile)
    {
        if (WindowState == WindowState.Minimized) SystemCommands.RestoreWindow(this);
        Activate();
        Expand(tile);
    }

    void Window_Activated(object? s, EventArgs e) => (Tiles?.Expanded as SearchTile)?.MarkViewed();

    void Window_Closed(object? s, EventArgs e)
    {
        Store.Save();
        foreach (var t in OpenTiles) t.Close();
        Application.Current.Shutdown();
    }

    void Front_Changed(object s, RoutedEventArgs e)
    {
        Store.Data.BringToFront = FrontBox.IsChecked == true;
        Store.Save();
    }

    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window, int command);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int w, int h, uint flags);

    /// <summary>Puts the window above the others but leaves the keyboard where it is, such as in the game.</summary>
    void RaiseWithoutFocus()
    {
        const int showNoActivate = 4;
        const uint noSizeMoveActivate = 1 | 2 | 16;
        IntPtr topmost = -1, notTopmost = -2;
        var handle = new WindowInteropHelper(this).Handle;
        if (WindowState == WindowState.Minimized) ShowWindow(handle, showNoActivate);
        // Going through topmost gets past Windows' rule that background programs may not raise themselves.
        SetWindowPos(handle, topmost, 0, 0, 0, 0, noSizeMoveActivate);
        SetWindowPos(handle, notTopmost, 0, 0, 0, 0, noSizeMoveActivate);
    }

    [StructLayout(LayoutKind.Sequential)]
    struct FlashInfo { public int Size; public IntPtr Window; public uint Flags, Count, Timeout; }
    [DllImport("user32.dll")] static extern bool FlashWindowEx(ref FlashInfo info);

    void FlashTaskbar()
    {
        const uint tray = 2, untilForeground = 12;
        var info = new FlashInfo
        {
            Size = Marshal.SizeOf<FlashInfo>(),
            Window = new WindowInteropHelper(this).Handle,
            Flags = tray | untilForeground,
            Count = uint.MaxValue,
        };
        FlashWindowEx(ref info);
    }

    // ---- Saved searches ----

    void SaveSearch(SearchTile tile)
    {
        // A search that already has a real name keeps it, so saving again updates the same entry.
        var suggested = tile.HasPlaceholderName && SearchUrl.ItemName(tile.Url) is { } item ? FreeName(item) : tile.SearchName;
        if (NameDialog.Ask(this, "Save search", suggested) is not { } name) return;
        var existing = Find(name);
        if (existing != null && existing.Url != tile.Url && !MessageDialog.Confirm(this, $"Replace the saved search \"{existing.Name}\"?", "Replace")) return;
        if (existing != null) (existing.Name, existing.Url) = (name, tile.Url);
        else Store.Data.Searches.Add(new SavedSearch { Name = name, Url = tile.Url });
        tile.Rename(name);
        Store.Save();
        ShowSaved();
    }

    static SavedSearch? Find(string name) =>
        Store.Data.Searches.Find(x => x.Name.Equals(name, StringComparison.CurrentCultureIgnoreCase));

    /// <summary>The name itself, or with a number added if a saved search already uses it.</summary>
    static string FreeName(string name)
    {
        var free = name;
        for (var n = 2; Find(free) != null; n++) free = $"{name} ({n})";
        return free;
    }

    void ShowSaved()
    {
        SavedList.Children.Clear();
        NoSaved.Visibility = Store.Data.Searches.Count == 0 ? Visibility.Visible : Visibility.Collapsed;
        foreach (var search in Store.Data.Searches.OrderBy(x => x.Name, StringComparer.CurrentCultureIgnoreCase))
        {
            var row = new DockPanel { Margin = new(0, 0, 0, 4) };
            var more = new Button { Style = (Style)FindResource("Icon"), Content = MoreGlyph, ToolTip = "More options" };
            AutomationProperties.SetName(more, "Options for " + search.Name);
            DockPanel.SetDock(more, Dock.Right);
            row.Children.Add(more);
            row.ContextMenu = new ContextMenu
            {
                Items =
                {
                    MenuEntry("Copy URL", () => CopyUrl(search, more)),
                    MenuEntry("Create a copy…", () => DuplicateSaved(search)),
                    MenuEntry("Rename…", () => RenameSaved(search)),
                    MenuEntry("Delete…", () => DeleteSaved(search)),
                },
            };
            more.Click += (_, _) => { row.ContextMenu.PlacementTarget = more; row.ContextMenu.IsOpen = true; };
            var open = new Button
            {
                Content = new TextBlock { Text = search.Name, TextTrimming = TextTrimming.CharacterEllipsis },
                HorizontalContentAlignment = HorizontalAlignment.Left,
                Padding = new(8, 6, 8, 6),
                ToolTip = "Open " + search.Name,
            };
            AutomationProperties.SetName(open, "Open " + search.Name);
            // Opens as a tile; collapse any expanded one so it can be seen.
            open.Click += (_, _) => { if (Open(search.Name, search.Url) != null) Expand(null); };
            row.Children.Add(open);
            SavedList.Children.Add(row);
        }
    }

    const string MoreGlyph = "\uE712", DoneGlyph = "\uE73E";

    static MenuItem MenuEntry(string text, Action run)
    {
        var item = new MenuItem { Header = text };
        item.Click += (_, _) => run();
        return item;
    }

    async void CopyUrl(SavedSearch search, Button feedback)
    {
        try { Clipboard.SetDataObject(search.Url, true); }
        catch (ExternalException)
        {
            MessageDialog.Show(this, "Another program is using the clipboard. Try again.");
            return;
        }
        feedback.Content = DoneGlyph;
        await Task.Delay(1500);
        feedback.Content = MoreGlyph;
    }

    void DuplicateSaved(SavedSearch search)
    {
        if (NameDialog.Ask(this, "Create a copy", FreeName(search.Name)) is not { } name) return;
        if (Find(name) is { } other)
        {
            MessageDialog.Show(this, $"\"{other.Name}\" already exists.");
            return;
        }
        Store.Data.Searches.Add(new SavedSearch { Name = name, Url = search.Url });
        Store.Save();
        ShowSaved();
    }

    void DeleteSaved(SavedSearch search)
    {
        if (!MessageDialog.Confirm(this, $"Delete the saved search \"{search.Name}\"?", "Delete")) return;
        Store.Data.Searches.Remove(search);
        Store.Save();
        ShowSaved();
    }

    void RenameSaved(SavedSearch search)
    {
        if (NameDialog.Ask(this, "Rename search", search.Name) is not { } name) return;
        if (Find(name) is { } other && other != search)
        {
            MessageDialog.Show(this, $"\"{other.Name}\" already exists.");
            return;
        }
        search.Name = name;
        Store.Save();
        ShowSaved();
    }

    // ---- Sound ----

    void ShowSound()
    {
        var mute = Store.Data.Muted ? "Unmute alerts" : "Mute alerts";
        MuteButton.Content = Store.Data.Muted ? "\uE74F" : "\uE767";
        MuteButton.ToolTip = mute;
        AutomationProperties.SetName(MuteButton, mute);
        SoundButton.Content = Store.Data.SoundFile == null ? "Choose…" : "Use default";
        SoundButton.ToolTip = Store.Data.SoundFile ?? "Pick your own WAV or MP3";
    }

    void Mute_Click(object s, RoutedEventArgs e)
    {
        Store.Data.Muted = !Store.Data.Muted;
        Store.Save();
        ShowSound();
    }

    void TestSound_Click(object s, RoutedEventArgs e) => AlertSound.Hit(force: true);

    void ChooseSound_Click(object s, RoutedEventArgs e)
    {
        if (Store.Data.SoundFile != null) Store.Data.SoundFile = null;
        else
        {
            var d = new OpenFileDialog { Title = "Choose alert sound", Filter = "Sound files|*.wav;*.mp3;*.wma;*.m4a" };
            if (d.ShowDialog(this) != true) return;
            Store.Data.SoundFile = d.FileName;
        }
        Store.Save();
        ShowSound();
        AlertSound.Hit(force: true);
    }
}
