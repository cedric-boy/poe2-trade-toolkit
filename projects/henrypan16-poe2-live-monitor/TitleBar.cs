using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Media;

namespace PoeLiveMonitor;

/// <summary>Colours the native title bar with the app's theme, so Windows' own snapping and buttons keep working.</summary>
public static class TitleBar
{
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr window, int attribute, ref int value, int size);
    const int DarkMode = 20, BorderColor = 34, CaptionColor = 35, TextColor = 36;

    /// <summary>Call from a window's constructor, so the colours are set before it is first shown.</summary>
    public static void Match(Window window) => window.SourceInitialized += (_, _) =>
    {
        var handle = new WindowInteropHelper(window).Handle;
        // Windows 10 only knows dark mode and ignores the rest.
        Set(handle, DarkMode, 1);
        Set(handle, CaptionColor, ThemeColor("Panel"));
        Set(handle, TextColor, ThemeColor("Text"));
        Set(handle, BorderColor, ThemeColor("Line"));
    };

    static void Set(IntPtr handle, int attribute, int value) => DwmSetWindowAttribute(handle, attribute, ref value, sizeof(int));

    static int ThemeColor(string key)
    {
        var c = ((SolidColorBrush)Application.Current.FindResource(key)).Color;
        return c.R | c.G << 8 | c.B << 16;
    }
}
