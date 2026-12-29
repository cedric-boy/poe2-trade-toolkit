using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;

namespace PoeLiveMonitor;

public partial class AddUrlDialog : Window
{
    readonly string _defaultName;
    string _url = "", _suggested;

    AddUrlDialog(string defaultName)
    {
        InitializeComponent();
        TitleBar.Match(this);
        NameInput.Text = _suggested = _defaultName = defaultName;
        UrlInput.Text = CopiedLink();
        Check();
        Loaded += (_, _) => { UrlInput.Focus(); UrlInput.SelectAll(); };
    }

    public static (string Name, string Url)? Ask(Window owner, string defaultName)
    {
        var d = new AddUrlDialog(defaultName) { Owner = owner };
        if (d.ShowDialog() != true) return null;
        var name = d.NameInput.Text.Trim();
        return (name == "" ? defaultName : name, d._url);
    }

    /// <summary>The clipboard's text if it is already a usable search link.</summary>
    static string CopiedLink()
    {
        try
        {
            var text = Clipboard.GetText().Trim();
            return SearchUrl.TryParse(text, out _, out _) ? text : "";
        }
        catch (ExternalException) { return ""; } // Another program is holding the clipboard.
    }

    void Check()
    {
        var empty = UrlInput.Text.Trim() == "";
        var message = "Paste the address of a search from pathofexile2.com.";
        var ok = !empty && SearchUrl.TryParse(UrlInput.Text, out _url, out message);
        Ok.IsEnabled = ok;
        // Follow the pasted link until the user types a name of their own.
        if (NameInput.Text == _suggested)
            NameInput.Text = _suggested = (ok ? SearchUrl.ItemName(_url) : null) ?? _defaultName;
        Message.Text = message;
        Message.Foreground = empty ? (Brush)FindResource("Muted") : ok ? Brushes.LimeGreen : Brushes.Tomato;
    }

    void Url_Changed(object s, TextChangedEventArgs e) => Check();
    void Ok_Click(object s, RoutedEventArgs e) => DialogResult = true;
}
