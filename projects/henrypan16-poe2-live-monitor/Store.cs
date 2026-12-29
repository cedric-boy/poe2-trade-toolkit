using System.IO;
using System.Text.Json;

namespace PoeLiveMonitor;

public class SavedSearch
{
    public string Name { get; set; } = "";
    public string Url { get; set; } = "";
}

public class AppData
{
    public List<SavedSearch> Searches { get; set; } = [];
    public double Volume { get; set; } = 0.8;
    public bool Muted { get; set; }
    /// <summary>Raise the window above others when a search matches.</summary>
    public bool BringToFront { get; set; }
    /// <summary>Custom alert sound; null uses the built-in chime.</summary>
    public string? SoundFile { get; set; }
}

/// <summary>Saved searches and settings, kept as one JSON file in the user's local app data.</summary>
public static class Store
{
    public static readonly string Dir = Environment.GetEnvironmentVariable("POELM_DATA_DIR")
        ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "POE Live Monitor");

    static readonly string FilePath = Path.Combine(Dir, "data.json");
    static readonly JsonSerializerOptions Options = new() { WriteIndented = true };

    public static AppData Data { get; } = Load();

    static AppData Load()
    {
        Directory.CreateDirectory(Dir);
        if (!File.Exists(FilePath)) return new AppData();
        try
        {
            return JsonSerializer.Deserialize<AppData>(File.ReadAllText(FilePath)) ?? new AppData();
        }
        catch (JsonException)
        {
            // Keep the unreadable file so the searches in it can be recovered by hand.
            File.Copy(FilePath, FilePath + ".bad", true);
            return new AppData();
        }
    }

    public static void Save()
    {
        var tmp = FilePath + ".tmp";
        File.WriteAllText(tmp, JsonSerializer.Serialize(Data, Options));
        File.Move(tmp, FilePath, true);
    }
}
