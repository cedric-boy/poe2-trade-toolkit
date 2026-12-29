using System.IO;
using System.Windows.Media;

namespace PoeLiveMonitor;

/// <summary>Plays the alert, using generated chimes unless the user picked their own file.</summary>
public static class AlertSound
{
    static readonly MediaPlayer Player = new();
    static readonly string HitFile = Path.Combine(Store.Dir, "chime.wav");
    static readonly string WarnFile = Path.Combine(Store.Dir, "warning.wav");
    static DateTime _last;

    static AlertSound()
    {
        // A custom file that is unsupported must not turn into a silent alert.
        Player.MediaFailed += (_, _) => { if (Player.Source?.LocalPath == Store.Data.SoundFile) Start(HitFile); };
        WriteChime(HitFile, [880, 1174.66, 1567.98], 0.13);
        WriteChime(WarnFile, [440, 330], 0.22);
    }

    public static void Hit(bool force = false)
    {
        // Busy searches can match several times a second; do not restart the sound each time.
        if (!force && (Store.Data.Muted || DateTime.UtcNow - _last < TimeSpan.FromSeconds(1.5))) return;
        _last = DateTime.UtcNow;
        var custom = Store.Data.SoundFile;
        Start(custom != null && File.Exists(custom) ? custom : HitFile);
    }

    public static void Warning()
    {
        if (!Store.Data.Muted) Start(WarnFile);
    }

    static void Start(string file)
    {
        Player.Open(new Uri(file));
        Player.Volume = Store.Data.Volume;
        Player.Play();
    }

    static void WriteChime(string path, double[] notes, double gap)
    {
        const int rate = 44100;
        var samples = new double[(int)(rate * (gap * notes.Length + 0.7))];
        for (var n = 0; n < notes.Length; n++)
            for (var i = (int)(n * gap * rate) + 1; i < samples.Length; i++)
            {
                var t = (double)i / rate - n * gap;
                var envelope = Math.Min(t / 0.005, 1) * Math.Exp(-6 * t);
                samples[i] += envelope * (Math.Sin(2 * Math.PI * notes[n] * t) + 0.3 * Math.Sin(4 * Math.PI * notes[n] * t));
            }
        var peak = samples.Max(Math.Abs);

        using var w = new BinaryWriter(File.Create(path));
        w.Write("RIFF"u8); w.Write(36 + samples.Length * 2); w.Write("WAVEfmt "u8);
        w.Write(16); w.Write((short)1); w.Write((short)1); w.Write(rate); w.Write(rate * 2);
        w.Write((short)2); w.Write((short)16);
        w.Write("data"u8); w.Write(samples.Length * 2);
        foreach (var s in samples) w.Write((short)(s / peak * 30000));
    }
}
