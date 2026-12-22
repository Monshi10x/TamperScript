# Run explicitly in an elevated PowerShell window on the office print host.
# Scope only to the chosen private interface, TCP port and local subnet.
param(
    [Parameter(Mandatory=$true)][string]$HostAddress,
    [ValidateRange(1024,65535)][int]$Port=8765
)
$ErrorActionPreference = 'Stop'
$ip = [System.Net.IPAddress]::Parse($HostAddress)
if ($ip.AddressFamily -ne [System.Net.Sockets.AddressFamily]::InterNetwork) {
    throw 'Choose a private IPv4 address.'
}
$b = $ip.GetAddressBytes()
if (-not ($b[0] -eq 10 -or ($b[0] -eq 192 -and $b[1] -eq 168) -or
    ($b[0] -eq 172 -and $b[1] -ge 16 -and $b[1] -le 31))) {
    throw 'Only RFC1918 office LAN addresses are allowed.'
}
if (-not (Get-NetIPAddress -AddressFamily IPv4 -IPAddress $HostAddress -ErrorAction SilentlyContinue)) {
    throw 'The address must belong to this computer.'
}
$name = "Signarama Office Print ($HostAddress TCP $Port)"
if (Get-NetFirewallRule -DisplayName $name -ErrorAction SilentlyContinue) {
    Write-Host "Rule already exists: $name"
    exit
}
New-NetFirewallRule -DisplayName $name -Direction Inbound -Action Allow -Protocol TCP `
    -LocalAddress $HostAddress -LocalPort $Port -RemoteAddress LocalSubnet -Profile Private,Domain
Write-Host 'Rule created. Do not expose or forward this port to the Internet.'
