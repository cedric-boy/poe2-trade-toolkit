using System.Windows;
using System.Windows.Controls;

namespace PoeLiveMonitor;

/// <summary>
/// Lays tiles out as an even grid, or gives one tile the whole area. The other tiles are then parked
/// off-screen, not hidden: hiding a WebView2 marks its page as hidden, which would throttle it.
/// </summary>
public class TileGrid : Panel
{
    UIElement? _expanded;
    public UIElement? Expanded
    {
        get => _expanded;
        set { _expanded = value; InvalidateMeasure(); InvalidateArrange(); }
    }

    (int Cols, int Rows) Shape(Size size)
    {
        // At least 2x2, so a tile is always visibly smaller than an expanded one.
        var count = Math.Max(InternalChildren.Count, 4);
        var best = (2, 2);
        var bestScore = 0.0;
        for (var cols = 2; cols <= count; cols++)
        {
            var rows = (count + cols - 1) / cols;
            // Pick the shape whose cells fit the largest 4:3 page.
            var score = Math.Min(size.Width / cols, size.Height / rows * 4 / 3);
            if (score > bestScore) (best, bestScore) = ((cols, rows), score);
        }
        return best;
    }

    protected override Size MeasureOverride(Size available)
    {
        var (cols, rows) = Shape(available);
        var cell = new Size(available.Width / cols, available.Height / rows);
        foreach (UIElement c in InternalChildren) c.Measure(c == Expanded ? available : cell);
        return available;
    }

    protected override Size ArrangeOverride(Size size)
    {
        var (cols, rows) = Shape(size);
        double w = size.Width / cols, h = size.Height / rows;
        for (var i = 0; i < InternalChildren.Count; i++)
        {
            var c = InternalChildren[i];
            if (c == Expanded) c.Arrange(new Rect(size));
            else c.Arrange(new Rect(i % cols * w - (Expanded != null ? 20000 : 0), i / cols * h, w, h));
        }
        return size;
    }
}
