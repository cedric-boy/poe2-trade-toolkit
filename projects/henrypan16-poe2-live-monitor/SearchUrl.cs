using System.IO;
using System.IO.Compression;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace PoeLiveMonitor;

/// <summary>Checks pasted trade links: https://pathofexile2.com/trade/search/poe2/{league}/{search}[/live]</summary>
public static partial class SearchUrl
{
    const string Host = "pathofexile2.com";

    // An optional language prefix, as in /de/trade, is kept.
    [GeneratedRegex("^(/[a-z]{2})?/trade/search/poe2/(?<league>[^/]+)/(?<search>(?!live/?$)[^/]+)(/live)?/?$")]
    private static partial Regex SearchPath();

    [GeneratedRegex("^[A-Za-z0-9_-]+$")]
    private static partial Regex SearchCode();

    /// <summary>
    /// On success <paramref name="url"/> is the link with live search switched on and <paramref name="message"/>
    /// names the league; otherwise the message says what is wrong.
    /// </summary>
    public static bool TryParse(string text, out string url, out string message)
    {
        url = "";
        text = text.Trim();
        if (!text.Contains("://")) text = "https://" + text;
        if (!Uri.TryCreate(text, UriKind.Absolute, out var uri) || uri.Scheme is not ("https" or "http"))
            return Fail("That is not a web address.", out message);
        if (uri.Host is not (Host or "www." + Host))
            return Fail($"The link must be from {Host}.", out message);
        if (uri.AbsolutePath.Contains("/trade/exchange/"))
            return Fail("That is a bulk exchange link. The site only offers live search for item searches.", out message);

        var match = SearchPath().Match(uri.AbsolutePath);
        if (!match.Success)
            return Fail("That page is not a search. Run the search on the site first, then copy the address.", out message);
        var search = match.Groups["search"].Value;
        if (!SearchCode().IsMatch(search) || !IsComplete(search))
            return Fail("The search code in the link is damaged or cut off. Copy the whole address again.", out message);

        url = $"https://{Host}{match.Groups[1].Value}/trade/search/poe2/{match.Groups["league"].Value}/{search}/live";
        message = "Search in " + Uri.UnescapeDataString(match.Groups["league"].Value);
        return true;
    }

    /// <summary>The item a link searches for, or null if it names none or cannot be read.</summary>
    public static string? ItemName(string url)
    {
        if (!Uri.TryCreate(url.Trim(), UriKind.Absolute, out var uri)) return null;
        var match = SearchPath().Match(uri.AbsolutePath);
        if (!match.Success || Unpack(match.Groups["search"].Value) is not { } query) return null;
        if (query.TryGetProperty("query", out var inner) && inner.ValueKind == JsonValueKind.Object) query = inner;
        // The site stores either free text, or a base type with a name in front of it for uniques.
        var name = Text(query, "term") ?? string.Join(" ", new[] { Text(query, "name"), Text(query, "type") }.OfType<string>());
        return name == "" ? null : name.Length > 80 ? name[..80] : name;
    }

    /// <summary>Reads a value the site stores as text, or as an object when several items share the name.</summary>
    static string? Text(JsonElement query, string key)
    {
        if (!query.TryGetProperty(key, out var value)) return null;
        if (value.ValueKind == JsonValueKind.Object && !value.TryGetProperty("option", out value)) return null;
        return value.ValueKind == JsonValueKind.String && value.GetString()!.Trim() is { Length: > 0 } text ? text : null;
    }

    static bool Fail(string reason, out string message)
    {
        message = reason;
        return false;
    }

    /// <summary>A partial copy of a packed search can be spotted here; any other code only the site can judge.</summary>
    static bool IsComplete(string code) => !code.StartsWith("H4sI") || Unpack(code) != null;

    /// <summary>The site packs the whole search into the link as gzipped JSON. Null if it is damaged or not packed.</summary>
    static JsonElement? Unpack(string code)
    {
        if (!code.StartsWith("H4sI")) return null;
        try
        {
            var base64 = code.Replace('-', '+').Replace('_', '/');
            var bytes = Convert.FromBase64String(base64.PadRight((base64.Length + 3) / 4 * 4, '='));
            var content = new MemoryStream();
            using (var gzip = new GZipStream(new MemoryStream(bytes), CompressionMode.Decompress)) gzip.CopyTo(content);
            // GZipStream accepts a missing tail, so compare with the length stored in the last four bytes.
            if (BitConverter.ToUInt32(bytes, bytes.Length - 4) != content.Length) return null;
            using var json = JsonDocument.Parse(content.ToArray());
            return json.RootElement.ValueKind == JsonValueKind.Object ? json.RootElement.Clone() : null;
        }
        catch (Exception e) when (e is FormatException or InvalidDataException or JsonException or ArgumentException)
        {
            return null;
        }
    }
}
