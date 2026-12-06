' Starts the Discord bridge with no console window. Put a shortcut to this file in shell:startup to run at login.
Set fso = CreateObject("Scripting.FileSystemObject")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = dir
sh.Run "cmd /c node """ & dir & "\bridge.js"" >> """ & dir & "\bridge.log"" 2>&1", 0, False
