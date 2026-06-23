' Launch Split Explorer without showing a CMD window.

Option Explicit

Dim fso, shell, scriptDir, exePath, releaseDir, folder, portableFile

Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)

exePath = scriptDir & "\release-out\win-unpacked\Split Explorer.exe"

If Not fso.FileExists(exePath) Then
  releaseDir = scriptDir & "\release-out"
  If fso.FolderExists(releaseDir) Then
    Set folder = fso.GetFolder(releaseDir)
    For Each portableFile In folder.Files
      If InStr(LCase(portableFile.Name), "portable") > 0 Then
        If LCase(Right(portableFile.Name, 4)) = ".exe" Then
          exePath = portableFile.Path
          Exit For
        End If
      End If
    Next
  End If
End If

If fso.FileExists(exePath) Then
  shell.Run Chr(34) & exePath & Chr(34), 1, False
Else
  MsgBox "Split Explorer is not built yet." & vbCrLf & vbCrLf & "Run: npm run electron:pack", vbExclamation, "Split Explorer"
End If
