#!/usr/bin/env perl
# Tiny static file server (core modules only) for local preview:
#   perl scripts/dev-server.pl [port]
# Fork-per-connection (no blocking), read timeouts, HTTP Range support
# so audio seeking works. For development only.
use strict;
use warnings;
use IO::Socket::INET;
use IO::File;
use POSIX qw(strftime);
use Socket qw(inet_ntoa sockaddr_in);

my $port = shift || 8317;
my $root = '.';

# Best-effort LAN IP (used by the "Test on phone" QR code). Uses the classic
# UDP-connect trick: picking a route to a public IP reveals the local address
# without sending any packets. Falls back to scanning network tools.
sub lan_ip {
  my $sock = eval { IO::Socket::INET->new(PeerAddr => '8.8.8.8:80', Proto => 'udp', Timeout => 2) };
  if ($sock) {
    my $ip = inet_ntoa((sockaddr_in($sock->sockname()))[1]);
    $sock->close;
    return $ip if defined $ip && $ip ne '127.0.0.1';
  }
  if ($^O eq 'MSWin32') {
    my $out = `ipconfig 2>NUL`;
    while ($out =~ /IPv4[^:]*:\s*([0-9]+\.[0-9]+\.[0-9]+\.[0-9]+)/g) {
      return $1 if $1 ne '127.0.0.1';
    }
  } else {
    my $out = `hostname -I 2>/dev/null`;
    for my $ip (split /\s+/, $out) {
      return $ip if $ip =~ /^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$/ && $ip ne '127.0.0.1';
    }
  }
  return undef;
}

my %MIME = (
  html => 'text/html; charset=utf-8', htm => 'text/html; charset=utf-8',
  css  => 'text/css; charset=utf-8',
  js   => 'text/javascript; charset=utf-8',
  json => 'application/json; charset=utf-8',
  png  => 'image/png', jpg => 'image/jpeg', jpeg => 'image/jpeg',
  svg  => 'image/svg+xml', ico => 'image/x-icon',
  mp3  => 'audio/mpeg', ogg => 'audio/ogg', oga => 'audio/ogg',
  wav  => 'audio/wav', m4a => 'audio/mp4', txt => 'text/plain; charset=utf-8',
  webmanifest => 'application/manifest+json',
);

sub json_out {
  my ($client, $data, $status) = @_;
  print $client "HTTP/1.1 $status\r\n",
    "Content-Type: application/json; charset=utf-8\r\n",
    "Content-Length: " . length($data) . "\r\n",
    "Access-Control-Allow-Origin: *\r\n",
    "Connection: close\r\n\r\n",
    $data;
}

sub serve_connection {
  my ($client) = @_;
  $client->autoflush(1);
  my $req = '';
  my $deadline = time() + 10;
  while (time() < $deadline) {
    my $buf = '';
    my $n = sysread($client, $buf, 8192);
    last unless defined $n && $n > 0;
    $req .= $buf;
    last if $req =~ /\r?\n\r?\n/;
  }
  if ($req =~ m{^GET\s+(\S+)}i) {
    my $path = $1;
    $path =~ s/\?.*//;
    $path =~ s/%([0-9A-Fa-f]{2})/chr(hex($1))/ge;
    $path =~ s/\.\.//g;

    # LAN info for the "Test on phone" QR code
    if ($path eq '/lan-ip.json') {
      my $ip = lan_ip();
      my $body = $ip ? qq({"ip":"$ip"}) : '{"ip":null}';
      json_out($client, $body, '200 OK');
      close $client;
      return;
    }

    my $file = $root . ($path eq '/' ? '/index.html' : $path);
    if (-f $file) {
      my $ext = $file =~ /\.([A-Za-z0-9]+)$/ ? lc($1) : '';
      my $type = $MIME{$ext} || 'application/octet-stream';
      my $size = -s $file;
      my $fh = IO::File->new($file, 'r');
      if ($fh) {
        # HTTP Range support (media seeking)
        my ($start, $end) = (0, $size - 1);
        my $range = $req =~ /^Range:\s*bytes=(\d*)-(\d*)/mi ? [$1, $2] : undef;
        my $partial = 0;
        if ($range) {
          my ($rs, $re) = @$range;
          $start = length($rs) ? $rs + 0 : 0;
          $end = length($re) ? $re + 0 : $size - 1;
          $end = $size - 1 if $end >= $size;
          $start = 0 if $start >= $size;
          $partial = 1 if $end > $start || $start > 0;
          $end = $start if $end < $start;
        }
        my $len = $end - $start + 1;
        seek $fh, $start, 0;
        my $data = '';
        my $remaining = $len;
        while ($remaining > 0) {
          my $chunk;
          my $got = read $fh, $chunk, ($remaining < 65536 ? $remaining : 65536);
          last unless defined $got && $got > 0;
          $data .= $chunk;
          $remaining -= $got;
        }
        $fh->close;
        my $status = $partial ? "206 Partial Content" : "200 OK";
        print $client "HTTP/1.1 $status\r\n",
          "Content-Type: $type\r\n",
          "Content-Length: $len\r\n",
          ($partial ? "Content-Range: bytes $start-$end/$size\r\n" : ""),
          "Accept-Ranges: bytes\r\n",
          "Cache-Control: no-cache\r\n",
          "Access-Control-Allow-Origin: *\r\n",
          "Connection: close\r\n\r\n",
          $data;
      } else {
        print $client "HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\n\r\n";
      }
    } else {
      print $client "HTTP/1.1 404 Not Found\r\nContent-Type: text/plain\r\nContent-Length: 9\r\nConnection: close\r\n\r\nNot found";
    }
  } else {
    print $client "HTTP/1.1 400 Bad Request\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
  }
  close $client;
}

# 0.0.0.0 so a phone on the same Wi-Fi can reach the site (for the QR code)
my $server = IO::Socket::INET->new(LocalAddr => '0.0.0.0', LocalPort => $port,
                                   Listen => 64, ReuseAddr => 1, Proto => 'tcp')
  or die "can't listen on $port: $!\n";
my $lan = lan_ip();
print "serving $root on http://127.0.0.1:$port\n";
print "LAN: http://" . ($lan || '?') . ":$port/  (for phone testing)\n";

while (my $client = $server->accept()) {
  my $pid = fork();
  if (!defined $pid) {
    serve_connection($client);
  } elsif ($pid == 0) {
    # child
    close $server;
    serve_connection($client);
    exit 0;
  } else {
    close $client;
    # reap finished children without blocking
    waitpid(-1, 1);
  }
}
