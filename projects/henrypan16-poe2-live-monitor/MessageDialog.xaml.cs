using System.Windows;

namespace PoeLiveMonitor;

/// <summary>Themed stand-in for MessageBox, whose look cannot be changed.</summary>
public partial class MessageDialog : Window
{
    MessageDialog(Window? owner, string text, string action, bool canCancel)
    {
        InitializeComponent();
        TitleBar.Match(this);
        Owner = owner;
        ShowInTaskbar = owner == null; // On its own it must be findable behind other windows.
        WindowStartupLocation = owner == null ? WindowStartupLocation.CenterScreen : WindowStartupLocation.CenterOwner;
        Body.Text = text;
        Ok.Content = action;
        // A lone OK button also has to answer to Escape.
        Ok.IsCancel = !canCancel;
        CancelButton.Visibility = canCancel ? Visibility.Visible : Visibility.Collapsed;
        Loaded += (_, _) => (canCancel ? CancelButton : Ok).Focus();
    }

    public static void Show(Window? owner, string text) => new MessageDialog(owner, text, "OK", false).ShowDialog();

    public static bool Confirm(Window owner, string text, string action) =>
        new MessageDialog(owner, text, action, true).ShowDialog() == true;

    void Ok_Click(object s, RoutedEventArgs e) => DialogResult = true;
}
