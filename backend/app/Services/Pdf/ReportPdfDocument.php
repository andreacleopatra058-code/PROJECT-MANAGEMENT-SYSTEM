<?php

namespace App\Services\Pdf;

/**
 * Minimal, dependency-free PDF document builder used for the Progress and
 * Final Project reports. Produces a "boxed sections" layout (title/subtitle
 * header, bordered section cards with either two-column key/value pairs or
 * ruled tables) similar to a typical formatted report template, using raw
 * PDF content-stream operators — no third-party PDF library required.
 */
class ReportPdfDocument
{
    private const PAGE_W = 595;

    private const PAGE_H = 842;

    private const MARGIN_X = 42;

    private const TOP = 800;

    private const BOTTOM = 50;

    private const MAROON = [0.588, 0.173, 0.188];

    private const MAROON_DARK = [0.478, 0.137, 0.149];

    private const GOLD = [0.780, 0.592, 0.031];

    private const GREEN = [0.024, 0.529, 0.216];

    private const RED = [0.706, 0.173, 0.145];

    private const INK = [0.125, 0.129, 0.141];

    private const INK_MUTED = [0.420, 0.443, 0.478];

    private const BORDER = [0.686, 0.596, 0.604];

    private const BORDER_LIGHT = [0.878, 0.847, 0.851];

    private const PAPER = [0.941, 0.965, 0.969];

    private const POSITIVE_WORDS = ['on track', 'approved', 'delivered', 'yes', 'completed', 'active'];

    private const NEGATIVE_WORDS = ['delayed', 'rejected', 'not delivered', 'pending', 'not started'];

    private array $pages = [];

    private string $stream = '';

    private float $y;

    private int $pageNumber = 1;

    private ?array $logo = null;

    private bool $started = false;

    public function __construct(
        private readonly string $projectLabel,
        private readonly string $reportLabel,
        private readonly string $title,
        private readonly string $subtitle,
    ) {
        $this->y = self::TOP;
    }

    public function setLogo(string $absolutePath): static
    {
        if (! is_file($absolutePath)) {
            return $this;
        }

        [$width, $height] = getimagesize($absolutePath) ?: [0, 0];
        if ($width <= 0 || $height <= 0) {
            return $this;
        }

        $this->logo = [
            'data' => file_get_contents($absolutePath),
            'width' => $width,
            'height' => $height,
        ];

        return $this;
    }

    public function addBlock(string $heading, ?array $table, ?string $text, string $style = 'listing'): static
    {
        if (! $this->started) {
            $this->started = true;
            $this->startPage();
        }

        if ($heading !== '') {
            $this->ensureSpace(26);
            $this->drawText(self::MARGIN_X, $this->y, strtoupper($heading), 'FB', 10.5, self::MAROON_DARK);
            $this->y -= 14;
        }

        if (! empty($table)) {
            $style === 'keyvalue' ? $this->drawKeyValueBox($table) : $this->drawListingBox($table);
        } elseif (! empty($text)) {
            $this->drawTextBox($text);
        } else {
            $this->drawTextBox('—');
        }

        $this->y -= 16;

        return $this;
    }

    public function render(): string
    {
        if (! $this->started) {
            $this->started = true;
            $this->startPage();
        }
        $this->finishPage();

        $fontRegular = 3;
        $fontBold = 4;
        $objects = [
            1 => '<< /Type /Catalog /Pages 2 0 R >>',
            $fontRegular => '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
            $fontBold => '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
        ];

        $resourceFonts = "/F1 {$fontRegular} 0 R /FB {$fontBold} 0 R";
        $logoObjectNumber = null;

        $nextObject = 5;
        if ($this->logo !== null) {
            $logoObjectNumber = $nextObject++;
            $objects[$logoObjectNumber] = $this->logoObject($this->logo);
        }

        $resourceXObject = $logoObjectNumber ? " /XObject << /Logo {$logoObjectNumber} 0 R >>" : '';
        $pageReferences = [];

        foreach ($this->pages as $pageIndex => $pageStream) {
            $pageObject = $nextObject++;
            $contentObject = $nextObject++;
            $pageReferences[] = "{$pageObject} 0 R";
            $objects[$pageObject] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '.self::PAGE_W.' '.self::PAGE_H."] /Resources << /Font << {$resourceFonts} >>{$resourceXObject} >> /Contents {$contentObject} 0 R >>";
            $objects[$contentObject] = '<< /Length '.strlen($pageStream).">>\nstream\n{$pageStream}\nendstream";
        }

        $objects[2] = '<< /Type /Pages /Kids ['.implode(' ', $pageReferences).'] /Count '.count($pageReferences).' >>';
        ksort($objects);

        $pdf = "%PDF-1.4\n";
        $offsets = [0];
        foreach ($objects as $number => $object) {
            $offsets[$number] = strlen($pdf);
            $pdf .= "{$number} 0 obj\n{$object}\nendobj\n";
        }

        $xref = strlen($pdf);
        $size = max(array_keys($objects)) + 1;
        $pdf .= "xref\n0 {$size}\n0000000000 65535 f \n";
        for ($number = 1; $number < $size; $number++) {
            $pdf .= sprintf("%010d 00000 n \n", $offsets[$number] ?? 0);
        }

        return $pdf."trailer << /Size {$size} /Root 1 0 R >>\nstartxref\n{$xref}\n%%EOF";
    }

    private function logoObject(array $logo): string
    {
        return '<< /Type /XObject /Subtype /Image /Width '.$logo['width'].' /Height '.$logo['height']
            .' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '.strlen($logo['data'])
            .">>\nstream\n".$logo['data']."\nendstream";
    }

    // ---- Layout primitives -------------------------------------------------

    private function ensureSpace(float $height): void
    {
        if ($this->y - $height < self::BOTTOM) {
            $this->finishPage();
            $this->startPage();
        }
    }

    private function startPage(): void
    {
        $this->stream = '';
        $this->y = self::TOP;
        $this->drawRunningHeader();
    }

    private function finishPage(): void
    {
        $this->drawFooter();
        $this->pages[] = $this->stream;
        $this->pageNumber++;
    }

    private function drawRunningHeader(): void
    {
        if ($this->pageNumber === 1) {
            $this->drawCoverHeader();

            return;
        }

        $labelWidth = (self::PAGE_W - 2 * self::MARGIN_X) * 0.6;
        $this->drawText(self::MARGIN_X, $this->y, $this->truncate(strtoupper($this->projectLabel), $labelWidth, 9, true), 'FB', 9, self::MAROON_DARK);
        $this->drawTextRight(self::PAGE_W - self::MARGIN_X, $this->y, $this->reportLabel, 'F', 9, self::INK_MUTED);
        $this->y -= 6;
        $this->line(self::MARGIN_X, $this->y, self::PAGE_W - self::MARGIN_X, $this->y, self::GOLD, 1.4);
        $this->y -= 18;
    }

    private function drawCoverHeader(): void
    {
        $logoW = 0;
        if ($this->logo !== null) {
            $logoH = 46;
            $logoW = $this->logo['width'] * ($logoH / $this->logo['height']);
            $this->drawImage(self::PAGE_W - self::MARGIN_X - $logoW, $this->y - $logoH + 8, $logoW, $logoH);
        }

        $titleWidth = (self::PAGE_W - 2 * self::MARGIN_X) - ($logoW > 0 ? $logoW + 14 : 0);
        $titleLines = $this->wrap($this->title, 20, true, $titleWidth);
        foreach ($titleLines as $i => $line) {
            $this->drawText(self::MARGIN_X, $this->y - ($i * 22), $line, 'FB', 18, self::MAROON_DARK);
        }
        $this->y -= (count($titleLines) * 22);

        $contentW = self::PAGE_W - 2 * self::MARGIN_X;
        $subtitleLines = $this->wrap($this->subtitle, 10.5, false, $contentW);
        foreach ($subtitleLines as $i => $line) {
            $this->drawText(self::MARGIN_X, $this->y - ($i * 14), $line, 'F', 10.5, self::INK_MUTED);
        }
        $this->y -= (count($subtitleLines) * 14) - 2;
        $this->y -= 12;
        $this->line(self::MARGIN_X, $this->y, self::PAGE_W - self::MARGIN_X, $this->y, self::GOLD, 2.2);
        $this->y -= 24;
    }

    private function drawFooter(): void
    {
        $this->drawText(self::MARGIN_X, 30, 'NSSF Project Management System', 'F', 8, self::INK_MUTED);
        $this->drawTextRight(self::PAGE_W - self::MARGIN_X, 30, "Page {$this->pageNumber}", 'F', 8, self::INK_MUTED);
        $this->line(self::MARGIN_X, 42, self::PAGE_W - self::MARGIN_X, 42, self::BORDER_LIGHT, 0.6);
    }

    private function drawKeyValueBox(array $rows): void
    {
        $half = (int) ceil(count($rows) / 2);
        $left = array_slice($rows, 0, $half);
        $right = array_slice($rows, $half);

        $contentW = self::PAGE_W - 2 * self::MARGIN_X;
        $gutter = 16;
        $colW = ($contentW - $gutter) / 2;
        $innerW = $colW - 18;
        $labelW = $innerW * 0.4;
        $valueW = $innerW - $labelW;

        $leftHeights = $this->keyValueRowHeights($left, $valueW);
        $rightHeights = $this->keyValueRowHeights($right, $valueW);
        $bodyH = max(array_sum($leftHeights), array_sum($rightHeights)) + 12;

        $this->ensureSpace($bodyH + 6);
        $boxTop = $this->y;
        $boxBottom = $this->y - $bodyH;

        $this->rect(self::MARGIN_X, $boxBottom, $contentW, $bodyH, self::BORDER);
        if (! empty($right)) {
            $this->line(self::MARGIN_X + $colW + $gutter / 2, $boxTop, self::MARGIN_X + $colW + $gutter / 2, $boxBottom, self::BORDER_LIGHT, 0.6);
        }

        $this->drawKeyValueColumn($left, self::MARGIN_X + 10, $labelW, $valueW, $boxTop - 15, $leftHeights);
        if (! empty($right)) {
            $this->drawKeyValueColumn($right, self::MARGIN_X + $colW + $gutter + 8, $labelW, $valueW, $boxTop - 15, $rightHeights);
        }

        $this->y = $boxBottom;
    }

    private function keyValueRowHeights(array $rows, float $valueW): array
    {
        return array_map(
            fn ($row) => max(20, 9 + min(2, max(1, count($this->wrap((string) $row[1], 9.5, true, $valueW)))) * 11),
            $rows
        );
    }

    private function drawKeyValueColumn(array $rows, float $x, float $labelW, float $valueW, float $startY, array $heights): void
    {
        $width = $labelW + $valueW;
        $cursorY = $startY;

        foreach ($rows as $index => [$label, $value]) {
            $rowH = $heights[$index];
            $this->drawText($x, $cursorY, $this->truncate((string) $label, $labelW, 9), 'F', 9, self::INK_MUTED);

            $lines = $this->wrap((string) $value, 9.5, true, $valueW);
            if (count($lines) > 2) {
                $lines = [$lines[0], rtrim((string) ($lines[1] ?? '')).'…'];
            }
            $color = $this->statusColor((string) $value) ?? self::INK;
            foreach ($lines as $lineIndex => $line) {
                $this->drawTextRight($x + $width, $cursorY - ($lineIndex * 11), $line, 'FB', 9.5, $color);
            }

            if ($index > 0) {
                $this->line($x, $cursorY + 7, $x + $width, $cursorY + 7, self::BORDER_LIGHT, 0.5);
            }

            $cursorY -= $rowH;
        }
    }

    private function drawListingBox(array $rows): void
    {
        $header = $rows[0];
        $body = array_slice($rows, 1);
        $columnCount = max(1, count($header));
        $contentW = self::PAGE_W - 2 * self::MARGIN_X;
        $widths = $this->columnWidths($columnCount, $contentW);

        if (empty($body)) {
            $this->drawTextBox('No records available.');

            return;
        }

        foreach (array_chunk($body, 14) as $chunkIndex => $chunk) {
            if ($chunkIndex > 0) {
                $this->ensureSpace(40);
            }
            $this->drawTable($header, $chunk, $widths);
        }
    }

    private function drawTable(array $header, array $rows, array $widths): void
    {
        $rowH = 18;
        $bodyH = (count($rows) + 1) * $rowH;
        $this->ensureSpace($bodyH + 6);

        $boxTop = $this->y;
        $contentW = self::PAGE_W - 2 * self::MARGIN_X;
        $boxBottom = $boxTop - $bodyH;

        $this->filledRect(self::MARGIN_X, $boxTop - $rowH, $contentW, $rowH, self::PAPER);
        $this->rect(self::MARGIN_X, $boxBottom, $contentW, $bodyH, self::BORDER);
        $this->line(self::MARGIN_X, $boxTop - $rowH, self::MARGIN_X + $contentW, $boxTop - $rowH, self::BORDER, 0.7);

        $x = self::MARGIN_X;
        foreach ($header as $i => $cell) {
            $w = $widths[$i] ?? ($contentW / count($header));
            $this->drawText($x + 6, $boxTop - 13, $this->truncate((string) $cell, $w - 10, 8.5), 'FB', 8.5, self::MAROON_DARK);
            if ($i > 0) {
                $this->line($x, $boxTop, $x, $boxBottom, self::BORDER_LIGHT, 0.5);
            }
            $x += $w;
        }

        foreach ($rows as $rowIndex => $row) {
            $rowTop = $boxTop - $rowH - ($rowIndex * $rowH);
            $x = self::MARGIN_X;
            foreach ($row as $i => $cell) {
                $w = $widths[$i] ?? ($contentW / count($header));
                $color = $this->statusColor((string) $cell) ?? self::INK;
                $this->drawText($x + 6, $rowTop - 13, $this->truncate((string) $cell, $w - 10, 8.5), 'F', 8.5, $color);
                if ($i > 0) {
                    $this->line($x, $rowTop, $x, $rowTop - $rowH, self::BORDER_LIGHT, 0.5);
                }
                $x += $w;
            }
            if ($rowIndex > 0) {
                $this->line(self::MARGIN_X, $rowTop, self::MARGIN_X + $contentW, $rowTop, self::BORDER_LIGHT, 0.5);
            }
        }

        $this->y = $boxBottom;
    }

    private function drawTextBox(string $text): void
    {
        $contentW = self::PAGE_W - 2 * self::MARGIN_X;
        $lines = $this->wrap($text, 10, false, $contentW - 24);
        $bodyH = count($lines) * 14 + 16;

        $this->ensureSpace($bodyH + 6);
        $boxTop = $this->y;
        $boxBottom = $boxTop - $bodyH;
        $this->rect(self::MARGIN_X, $boxBottom, $contentW, $bodyH, self::BORDER);

        foreach ($lines as $i => $line) {
            $this->drawText(self::MARGIN_X + 12, $boxTop - 16 - ($i * 14), $line, 'F', 10, self::INK);
        }

        $this->y = $boxBottom;
    }

    private function columnWidths(int $count, float $contentW): array
    {
        if ($count <= 1) {
            return [$contentW];
        }

        $first = $contentW * 0.34;
        $rest = ($contentW - $first) / ($count - 1);
        $widths = [$first];
        for ($i = 1; $i < $count; $i++) {
            $widths[] = $rest;
        }

        return $widths;
    }

    private function statusColor(string $value): ?array
    {
        $normalized = strtolower(trim($value));
        if ($normalized === '') {
            return null;
        }

        foreach (self::POSITIVE_WORDS as $word) {
            if ($normalized === $word) {
                return self::GREEN;
            }
        }

        foreach (self::NEGATIVE_WORDS as $word) {
            if ($normalized === $word) {
                return self::RED;
            }
        }

        return null;
    }

    // ---- Drawing primitives -------------------------------------------------

    private function drawText(float $x, float $y, string $text, string $font, float $size, array $color): void
    {
        [$r, $g, $b] = $color;
        $this->stream .= sprintf(
            "q %.3F %.3F %.3F rg BT /%s %.1F Tf %.2F %.2F Td (%s) Tj ET Q\n",
            $r, $g, $b, $font === 'FB' ? 'FB' : 'F1', $size, $x, $y, $this->escape($text)
        );
    }

    private function drawTextRight(float $rightX, float $y, string $text, string $font, float $size, array $color): void
    {
        $width = $this->textWidth($text, $size, $font === 'FB');
        $this->drawText($rightX - $width, $y, $text, $font, $size, $color);
    }

    private function drawImage(float $x, float $y, float $w, float $h): void
    {
        $this->stream .= sprintf("q %.2F 0 0 %.2F %.2F %.2F cm /Logo Do Q\n", $w, $h, $x, $y);
    }

    private function rect(float $x, float $y, float $w, float $h, array $color, float $lineWidth = 0.9): void
    {
        [$r, $g, $b] = $color;
        $this->stream .= sprintf("q %.3F %.3F %.3F RG %.2F w %.2F %.2F %.2F %.2F re S Q\n", $r, $g, $b, $lineWidth, $x, $y, $w, $h);
    }

    private function filledRect(float $x, float $y, float $w, float $h, array $color): void
    {
        [$r, $g, $b] = $color;
        $this->stream .= sprintf("q %.3F %.3F %.3F rg %.2F %.2F %.2F %.2F re f Q\n", $r, $g, $b, $x, $y, $w, $h);
    }

    private function line(float $x1, float $y1, float $x2, float $y2, array $color, float $lineWidth = 0.7): void
    {
        [$r, $g, $b] = $color;
        $this->stream .= sprintf("q %.3F %.3F %.3F RG %.2F w %.2F %.2F m %.2F %.2F l S Q\n", $r, $g, $b, $lineWidth, $x1, $y1, $x2, $y2);
    }

    // ---- Text metrics --------------------------------------------------------

    private function textWidth(string $text, float $size, bool $bold): float
    {
        return strlen($text) * $size * ($bold ? 0.56 : 0.50);
    }

    private function charsPerLine(float $width, float $size, bool $bold): int
    {
        $perChar = $size * ($bold ? 0.56 : 0.50);

        return max(4, (int) floor($width / max(0.1, $perChar)));
    }

    private function truncate(string $text, float $width, float $size, bool $bold = false): string
    {
        $max = $this->charsPerLine($width, $size, $bold);
        if (strlen($text) <= $max) {
            return $text;
        }

        return rtrim(substr($text, 0, max(1, $max - 1))).'…';
    }

    private function wrap(string $text, float $size, bool $bold, float $width): array
    {
        $max = $this->charsPerLine($width, $size, $bold);
        $lines = explode("\n", wordwrap($text, $max, "\n", true));

        return $lines ?: [''];
    }

    private function escape(string $value): string
    {
        $encoded = iconv('UTF-8', 'Windows-1252//TRANSLIT//IGNORE', $value) ?: '';

        return str_replace(['\\', '(', ')', "\r", "\n"], ['\\\\', '\\(', '\\)', ' ', ' '], $encoded);
    }
}
