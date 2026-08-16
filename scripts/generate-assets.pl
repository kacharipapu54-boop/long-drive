#!/usr/bin/env perl
# ==========================================================================
# LONG DRIVE RADIO — placeholder asset generator
# Generates: assets/background.png, assets/logo.png, assets/icon-192.png,
#            assets/icon-512.png, covers/default.png
# Pure Perl (uses core Compress::Zlib only). Run:  perl scripts/generate-assets.pl
# These are procedural placeholders — replace with real artwork anytime.
# ==========================================================================
use strict;
use warnings;
use Compress::Zlib ();

srand(42); # deterministic output

my $IMG = '';  # raw RGBA pixel buffer being drawn
my ($W, $H);

# ---------------------------------------------------------------- png bits
sub chunk {
    my ($type, $data) = @_;
    return pack('N', length($data)) . $type . $data . pack('N', Compress::Zlib::crc32($type . $data));
}
sub encode_png {
    my ($w, $h, $img) = @_;
    my $raw = '';
    for my $y (0 .. $h - 1) {
        $raw .= "\x00" . substr($img, $y * $w * 4, $w * 4);
    }
    my $idat = Compress::Zlib::compress($raw, 9);
    my $ihdr = pack('NNCCCCC', $w, $h, 8, 6, 0, 0, 0);
    return "\x89PNG\r\n\x1a\n" . chunk('IHDR', $ihdr) . chunk('IDAT', $idat) . chunk('IEND', '');
}
sub write_png {
    my ($file, $w, $h, $img) = @_;
    open my $fh, '>:raw', $file or die "cannot write $file: $!\n";
    print $fh encode_png($w, $h, $img);
    close $fh;
    print "wrote $file (" . (length(encode_png($w, $h, $img))) . " bytes)\n";
}

# ---------------------------------------------------------------- helpers
sub lerp { my ($a, $b, $t) = @_; return int($a + ($b - $a) * $t); }
sub clamp { my ($v, $lo, $hi) = @_; $v = $lo if $v < $lo; $v = $hi if $v > $hi; return $v; }

sub blend {
    my ($x, $y, $r, $g, $b, $a) = @_;
    $a = 255 if $a > 255;
    return if $x < 0 || $y < 0 || $x >= $W || $y >= $H || $a <= 0;
    my $i = ($y * $W + $x) * 4;
    my @px = unpack('C4', substr($IMG, $i, 4));
    my $f = $a / 255;
    substr($IMG, $i, 4, pack('C4',
        int($px[0] * (1 - $f) + $r * $f),
        int($px[1] * (1 - $f) + $g * $f),
        int($px[2] * (1 - $f) + $b * $f),
        $px[3] > $a ? $px[3] : $a));
}
sub setpx {
    my ($x, $y, $r, $g, $b) = @_;
    return if $x < 0 || $y < 0 || $x >= $W || $y >= $H;
    my $i = ($y * $W + $x) * 4;
    substr($IMG, $i, 4, pack('C4', $r, $g, $b, 255));
}
sub fill_rect {
    my ($x0, $y0, $x1, $y1, $r, $g, $b, $a) = @_;
    for my $y ($y0 .. $y1) {
        for my $x ($x0 .. $x1) { blend($x, $y, $r, $g, $b, $a); }
    }
}
sub in_rrect {
    my ($x, $y, $x0, $y0, $x1, $y1, $r) = @_;
    return 0 if $x < $x0 || $x > $x1 || $y < $y0 || $y > $y1;
    my $cx = $x < $x0 + $r ? $x0 + $r : ($x > $x1 - $r ? $x1 - $r : $x);
    my $cy = $y < $y0 + $r ? $y0 + $r : ($y > $y1 - $r ? $y1 - $r : $y);
    my ($dx, $dy) = ($x - $cx, $y - $cy);
    return ($dx * $dx + $dy * $dy) <= $r * $r ? 1 : 0;
}
sub in_circle {
    my ($x, $y, $cx, $cy, $r) = @_;
    my ($dx, $dy) = ($x - $cx, $y - $cy);
    return ($dx * $dx + $dy * $dy) <= $r * $r ? 1 : 0;
}
sub draw_stars {
    my ($count, $y0, $y1, $max_alpha) = @_;
    for (1 .. $count) {
        my $x = int(rand($W));
        my $y = int(rand($y1 - $y0)) + $y0;
        my $a = int(rand($max_alpha)) + 60;
        blend($x, $y, 255, 255, 255, $a);
        if (rand() < 0.25) { blend($x + 1, $y, 255, 255, 255, int($a * 0.7)); blend($x, $y + 1, 255, 255, 255, int($a * 0.7)); }
    }
}

# ------------------------------------------------------------------ roads
# Draw a perspective road: dashed centre line + soft edges, converging to a
# vanishing point. Assumes $IMG already has a ground gradient.
sub draw_road {
    my ($vx, $vy, $bottom_half, $y_bottom, $line_r, $line_g, $line_b, $line_a) = @_;
    $y_bottom = $H - 1 if $y_bottom >= $H;
    my $ground_top = $vy;
    my $y_range = $y_bottom - $ground_top;
    for my $y ($ground_top .. $y_bottom) {
        my $t = ($y - $ground_top) / $y_range;
        my $half = int($bottom_half * $t * $t);   # perspective: width grows quadratically
        my $i = ($y * $W) * 4;
        for my $dx (0 .. $half) {
            substr($IMG, $i + ($vx - $dx) * 4, 4, pack('C4', $line_r, $line_g, $line_b, 255));
            substr($IMG, $i + ($vx + $dx) * 4, 4, pack('C4', $line_r, $line_g, $line_b, 255)) if $dx > 0;
        }
    }
    # dashed centre line with perspective
    for my $i (0 .. 15) {
        my $t = $i / 15;
        my $yc = $y_bottom - ($t ** 1.7) * $y_range;
        my $half_h = int(6 + $t * 26);
        my $half_w = int(3 + $t * 9);
        my $y0 = $yc - $half_h;
        my $y1 = $yc;
        $y0 = $ground_top + 2 if $y0 < $ground_top + 2;
        for my $y ($y0 .. $y1) {
            my $i = ($y * $W) * 4;
            for my $dx (-$half_w .. $half_w) {
                substr($IMG, $i + ($vx + $dx) * 4, 4, pack('C4', 236, 238, 246, $line_a));
            }
        }
    }
}

# --------------------------------------------------------------- car motif
sub draw_car {
    my ($cx, $cy, $s) = @_;   # s = 512-based scale unit
    my $u = $s / 512;

    # body
    my ($bx0, $by0, $bx1, $by1) = ($cx - 130 * $u, $cy - 12 * $u, $cx + 140 * $u, $cy + 52 * $u);
    for my $y ($by0 .. $by1) {
        for my $x ($bx0 .. $bx1) {
            next unless in_rrect($x, $y, $bx0, $by0, $bx1, $by1, 22 * $u);
            my $tt = ($y - $by0) / ($by1 - $by0);
            blend($x, $y, lerp(124, 79, $tt), lerp(58, 70, $tt), lerp(237, 229, $tt), 255);
        }
    }
    # cabin
    my ($cx0, $cy0, $cx1, $cy1) = ($cx - 78 * $u, $cy - 66 * $u, $cx + 52 * $u, $cy - 10 * $u);
    for my $y ($cy0 .. $cy1) {
        for my $x ($cx0 .. $cx1) {
            next unless in_rrect($x, $y, $cx0, $cy0, $cx1, $cy1, 14 * $u);
            my $tt = ($y - $cy0) / ($cy1 - $cy0);
            blend($x, $y, lerp(196, 156, $tt), lerp(181, 120, $tt), lerp(253, 233, $tt), 255);
        }
    }
    # window
    my ($wx0, $wy0, $wx1, $wy1) = ($cx - 60 * $u, $cy - 58 * $u, $cx + 26 * $u, $cy - 18 * $u);
    for my $y ($wy0 .. $wy1) {
        for my $x ($wx0 .. $wx1) {
            next unless in_rrect($x, $y, $wx0, $wy0, $wx1, $wy1, 10 * $u);
            blend($x, $y, 20, 24, 40, 255);
        }
    }
    # wheels
    for my $wx ($cx - 96 * $u, $cx + 92 * $u) {
        my $r = 22 * $u;
        for my $y (int($cy + 30 * $u) .. int($cy + 30 * $u + 2 * $r)) {
            for my $x (int($wx - $r) .. int($wx + $r)) {
                next unless in_circle($x, $y, $wx, $cy + 30 * $u + $r, $r);
                blend($x, $y, 8, 10, 16, 255);
            }
        }
        # rim
        for my $y (int($cy + 30 * $u + $r - 8 * $u) .. int($cy + 30 * $u + $r + 8 * $u)) {
            for my $x (int($wx - 8 * $u) .. int($wx + 8 * $u)) {
                next unless in_circle($x, $y, $wx, $cy + 30 * $u + $r, 8 * $u);
                blend($x, $y, 60, 66, 92, 255);
            }
        }
    }
    # headlight
    my $hlx = $cx + 150 * $u;
    my $hly = $cy + 6 * $u;
    for my $y (int($hly - 10 * $u) .. int($hly + 10 * $u)) {
        for my $x (int($hlx - 10 * $u) .. int($hlx + 10 * $u)) {
            next unless in_circle($x, $y, $hlx, $hly, 9 * $u);
            blend($x, $y, 255, 236, 190, 255);
        }
    }
    # light beam (soft warm wedge to the right)
    for my $x (int($hlx) .. int($hlx + 170 * $u)) {
        my $t = ($x - $hlx) / (170 * $u);
        my $half = int(26 * $u * (0.25 + $t * 0.75));
        my $a = int(70 * (1 - $t));
        for my $dy (-$half .. $half) {
            blend($x, $hly + $dy, 255, 214, 140, $a) if $a > 4;
        }
    }
}

# ============================================================ background
sub gen_background {
    $W = 1600; $H = 900;
    my $horizon = 610;
    $IMG = '';
    for my $y (0 .. $H - 1) {
        my ($r, $g, $b);
        if ($y < $horizon) {
            my $t = $y / $horizon;
            ($r, $g, $b) = (lerp(3, 14, $t), lerp(4, 27, $t), lerp(9, 56, $t));
            # soft glow just above the horizon
            my $d = ($horizon - $y) / 90;
            if ($d < 1) {
                $r = int($r + (124 - $r) * (1 - $d) * 0.16);
                $g = int($g + (80 - $g) * (1 - $d) * 0.16);
                $b = int($b + (200 - $b) * (1 - $d) * 0.22);
            }
        } else {
            my $t = ($y - $horizon) / ($H - $horizon);
            ($r, $g, $b) = (lerp(10, 4, $t), lerp(14, 6, $t), lerp(24, 11, $t));
        }
        $IMG .= pack('C4', $r, $g, $b, 255) x $W;
    }
    draw_stars(150, 8, $horizon - 70, 200);
    # distant city lights near the horizon
    for (1 .. 60) {
        my $x = int(rand($W));
        my $y = int(rand(40)) + $horizon - 26;
        my $warm = rand() < 0.6;
        my ($r, $g, $b) = $warm ? (255, 214, 150) : (150, 200, 255);
        blend($x, $y, $r, $g, $b, 230);
        blend($x + 1, $y, $r, $g, $b, 150);
        blend($x, $y + 1, $r, $g, $b, 150);
        blend($x + 1, $y + 1, $r, $g, $b, 90);
    }
    # purple/blue horizon haze strips
    for my $i (0 .. 6) {
        my $y = $horizon - 8 - $i * 7;
        my $a = int(16 - $i * 2);
        next if $a <= 0;
        for my $x (0 .. $W - 1) { blend($x, $y, 124, 58, 237, $a); }
    }
    draw_road(800, $horizon, 480, $H, 14, 19, 28, 255);
    # road edge lines
    for my $y ($horizon .. $H - 1) {
        my $t = ($y - $horizon) / ($H - $horizon);
        my $half = int(480 * $t * $t);
        for my $dx (0 .. 2) {
            blend(800 - $half + $dx, $y, 36, 48, 72, 200);
            blend(800 + $half - $dx, $y, 36, 48, 72, 200);
        }
    }
    # soft warm headlight pool at the bottom
    for my $y (int($H * 0.55) .. $H - 1) {
        my $t = ($y - $H * 0.55) / ($H * 0.45);
        my $a = int(26 * $t);
        for my $x (int($W * 0.3) .. int($W * 0.7)) {
            blend($x, $y, 255, 214, 150, int($a * 0.35));
        }
    }
    write_png('assets/background.png', $W, $H, $IMG);
}

# ============================================================ logo / icons
sub gen_logo {
    my ($s, $file, $full_bleed) = @_;
    $W = $s; $H = $s;
    $IMG = '';
    $IMG = "\x00\x00\x00\x00" x ($s * $s);
    my $cx = $s / 2;

    if ($full_bleed) {
        # dark rounded-square badge
        my $rad = int($s * 0.20);
        for my $y (0 .. $s - 1) {
            for my $x (0 .. $s - 1) {
                next unless in_rrect($x, $y, 0, 0, $s - 1, $s - 1, $rad);
                my $t = $y / $s;
                setpx($x, $y, lerp(13, 5, $t), lerp(17, 7, $t), lerp(26, 13, $t));
            }
        }
        # purple glow centre
        for my $y (0 .. $s - 1) {
            for my $x (0 .. $s - 1) {
                my ($dx, $dy) = (($x - $cx) / $s, ($y - $s * 0.4) / $s);
                my $d = sqrt($dx * $dx + $dy * $dy);
                next if $d > 0.5;
                my $a = int(60 * (1 - $d * 2));
                blend($x, $y, 124, 58, 237, $a);
            }
        }
        draw_stars(int($s / 5), 8, int($s * 0.3), 190);
    } else {
        draw_stars(int($s / 5), 8, int($s * 0.3), 190);
    }

    # road
    my $vy = $s * 0.36;
    my $y_bottom = $s - 1;
    my $vx = $cx;
    for my $y (int($vy) .. $y_bottom) {
        my $t = ($y - $vy) / ($y_bottom - $vy);
        my $half = int($s * 0.40 * $t * $t);
        my $i = ($y * $W) * 4;
        for my $dx (0 .. $half) {
            substr($IMG, $i + ($vx - $dx) * 4, 4, pack('C4', 13, 17, 26, 255));
            substr($IMG, $i + ($vx + $dx) * 4, 4, pack('C4', 13, 17, 26, 255)) if $dx > 0;
        }
    }
    for my $i (0 .. 10) {
        my $t = $i / 10;
        my $yc = $y_bottom - ($t ** 1.7) * ($y_bottom - $vy);
        my $hh = int(4 + $t * 14);
        my $hw = int(2 + $t * 5);
        for my $y (int($yc - $hh) .. int($yc)) {
            my $i = ($y * $W) * 4;
            for my $dx (-$hw .. $hw) {
                substr($IMG, $i + ($vx + $dx) * 4, 4, pack('C4', 230, 233, 244, 235));
            }
        }
    }

    # car floating above the road
    draw_car($cx, $s * 0.56, $s);

    # big soft glow behind the car
    for my $y (int($s * 0.25) .. int($s * 0.5)) {
        for my $x (int($s * 0.25) .. int($s * 0.75)) {
            my ($dx, $dy) = (($x - $cx) / $s, ($y - $s * 0.38) / $s);
            my $d = sqrt($dx * $dx + $dy * $dy);
            next if $d > 0.28;
            blend($x, $y, 124, 58, 237, int(50 * (1 - $d / 0.28)));
        }
    }

    write_png($file, $s, $s, $IMG);
}

# ============================================================ default cover
sub gen_cover {
    my $s = 512;
    $W = $s; $H = $s;
    $IMG = '';
    for my $y (0 .. $s - 1) {
        my $t = $y / $s;
        my ($r, $g, $b);
        if ($y < $s * 0.5) {
            ($r, $g, $b) = (lerp(18, 10, $t * 2), lerp(23, 14, $t * 2), lerp(38, 24, $t * 2));
        } else {
            ($r, $g, $b) = (lerp(10, 5, ($t - 0.5) * 2), lerp(14, 7, ($t - 0.5) * 2), lerp(24, 12, ($t - 0.5) * 2));
        }
        $IMG .= pack('C4', $r, $g, $b, 255) x $s;
    }
    # purple + blue glows
    for my $y (0 .. $s - 1) {
        for my $x (0 .. $s - 1) {
            my ($dx, $dy) = (($x - $s * 0.5) / $s, ($y - $s * 0.34) / $s);
            my $d = sqrt($dx * $dx + $dy * $dy);
            next if $d > 0.52;
            blend($x, $y, 124, 58, 237, int(70 * (1 - $d / 0.52)));
            blend($x, $y, 56, 189, 248, int(40 * (1 - $d / 0.52)));
        }
    }
    draw_stars(60, 6, 200, 190);
    draw_road($s * 0.5, $s * 0.62, $s * 0.5, $s - 1, 16, 21, 32, 255);
    # vignette
    for my $y (0 .. $s - 1) {
        for my $x (0 .. $s - 1) {
            my ($dx, $dy) = (($x - $s * 0.5) / ($s * 0.5), ($y - $s * 0.5) / ($s * 0.5));
            my $d = sqrt($dx * $dx + $dy * $dy);
            next if $d < 0.85;
            my $a = int(140 * ($d - 0.85) / 0.6);
            blend($x, $y, 3, 4, 8, $a);
        }
    }
    write_png('covers/default.png', $s, $s, $IMG);
}

# ------------------------------------------------------------------- main
gen_background();
gen_logo(512, 'assets/logo.png', 0);
gen_logo(192, 'assets/icon-192.png', 1);
gen_logo(512, 'assets/icon-512.png', 1);
gen_cover();
print "done\n";
