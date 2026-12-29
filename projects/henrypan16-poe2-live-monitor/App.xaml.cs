using System.Security.Cryptography;
using System.Text;
using System.Windows;

namespace PoeLiveMonitor;

public partial class App : Application
{
    Mutex? _instance;

    protected override void OnStartup(StartupEventArgs e)
    {
        // Two copies would overwrite each other's saved searches.
        var key = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(Store.Dir.ToLowerInvariant())));
        _instance = new Mutex(true, "PoeLiveMonitor-" + key, out var first);
        if (!first)
        {
            MessageDialog.Show(null, "POE Live Monitor is already running.");
            Environment.Exit(0);
        }
        base.OnStartup(e);
    }
}
