$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
Write-Host "IsAdmin: $isAdmin"

$secLog = Get-WinEvent -ListLog Security -ErrorAction SilentlyContinue
Write-Host "SecurityLog: $($null -ne $secLog)"

$sysmon = Get-WinEvent -ListLog "Microsoft-Windows-Sysmon/Operational" -ErrorAction SilentlyContinue
Write-Host "Sysmon: $($null -ne $sysmon)"

try {
    $evts = Get-WinEvent -LogName Security -MaxEvents 3 -ErrorAction Stop | ConvertTo-Json -Depth 2
    Write-Host "SecurityReadable: TRUE"
    Write-Host "Sample: $($evts.Substring(0, [Math]::Min(300, $evts.Length)))"
} catch {
    Write-Host "SecurityReadable: FALSE - $($_.Exception.Message)"
}
