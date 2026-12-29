using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Threading;

namespace PoeLiveMonitor;

/// <summary>
/// Pop-up alerts in the screen corner. Windows' own notifications are silenced by Do Not Disturb, which
/// turns itself on during full-screen games, exactly when these alerts matter. Never takes focus.
/// </summary>
public partial class ToastWindow : Window
{
    [DllImport("user32.dll", EntryPoint = "GetWindowLongW")] static extern int GetWindowLong(IntPtr h, int i);
    [DllImport("user32.dll", EntryPoint = "SetWindowLongW")] static extern int SetWindowLong(IntPtr h, int i, int v);
    const int ExStyle = -20, NoActivate = 0x08000000, ToolWindow = 0x80;

    readonly Dictionary<object, (Border Card, DispatcherTimer Timer)> _toasts = [];

    public ToastWindow()
    {
        InitializeComponent();
        SourceInitialized += (_, _) =>
        {
            var h = new WindowInteropHelper(this).Handle;
            SetWindowLong(h, ExStyle, GetWindowLong(h, ExStyle) | NoActivate | ToolWindow);
        };
        SizeChanged += (_, _) =>
        {
            var area = SystemParameters.WorkArea;
            Left = area.Right - ActualWidth - 12;
            Top = area.Bottom - ActualHeight - 12;
        };
    }

    /// <summary>Shows a toast, replacing any with the same key.</summary>
    public void Notify(object key, string title, string body, Action onClick)
    {
        Discard(key);
        var card = new Border
        {
            Background = (Brush)FindResource("Raised"),
            BorderBrush = (Brush)FindResource("Gold"),
            BorderThickness = new(4, 1, 1, 1),
            CornerRadius = new(5),
            Padding = new(14, 11, 14, 12),
            Margin = new(0, 8, 0, 0),
            Cursor = Cursors.Hand,
            Child = new StackPanel
            {
                Children =
                {
                    new TextBlock
                    {
                        Text = title, FontSize = 14, FontWeight = FontWeights.SemiBold,
                        Foreground = (Brush)FindResource("Text"), TextTrimming = TextTrimming.CharacterEllipsis,
                    },
                    new TextBlock
                    {
                        Text = body, Margin = new(0, 3, 0, 0),
                        Foreground = (Brush)FindResource("Muted"), TextWrapping = TextWrapping.Wrap,
                    },
                },
            },
        };
        card.MouseLeftButtonUp += (_, _) => { Remove(key); onClick(); };
        var timer = new DispatcherTimer { Interval = TimeSpan.FromSeconds(10) };
        timer.Tick += (_, _) => Remove(key);
        timer.Start();
        _toasts[key] = (card, timer);
        Items.Children.Add(card);
        Show();
    }

    public void Remove(object key)
    {
        Discard(key);
        if (_toasts.Count == 0) Hide();
    }

    void Discard(object key)
    {
        if (!_toasts.Remove(key, out var t)) return;
        t.Timer.Stop();
        Items.Children.Remove(t.Card);
    }
}
