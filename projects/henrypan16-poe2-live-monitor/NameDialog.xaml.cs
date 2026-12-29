using System.Windows;
using System.Windows.Controls;

namespace PoeLiveMonitor;

public partial class NameDialog : Window
{
    NameDialog(string title, string initial)
    {
        InitializeComponent();
        TitleBar.Match(this);
        Title = title;
        Input.Text = initial;
        Loaded += (_, _) => { Input.Focus(); Input.SelectAll(); };
    }

    public static string? Ask(Window owner, string title, string initial)
    {
        var d = new NameDialog(title, initial) { Owner = owner };
        return d.ShowDialog() == true ? d.Input.Text.Trim() : null;
    }

    void Input_Changed(object s, TextChangedEventArgs e) => Ok.IsEnabled = Input.Text.Trim() != "";
    void Ok_Click(object s, RoutedEventArgs e) => DialogResult = true;
}
