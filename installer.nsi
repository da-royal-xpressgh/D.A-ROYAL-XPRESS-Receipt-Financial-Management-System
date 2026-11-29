!include "MUI2.nsh"

Name "D.A ROYAL XPRESS"
OutFile "downloads/DA-Royal-Xpress-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\DA-Royal-Xpress"
InstallDirRegKey HKCU "Software\DA-Royal-Xpress" "InstallDir"
RequestExecutionLevel user

SetCompressor /SOLID lzma

; Interface Settings
!define MUI_ABORTWARNING

; Pages
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\D.A ROYAL XPRESS.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Launch D.A ROYAL XPRESS"
!insertmacro MUI_PAGE_FINISH

; Uninstaller Pages
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "English"

Section "MainSection" SEC01
  SetOutPath "$INSTDIR"
  File /r "public/downloads/win-unpacked\*.*"
  
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "Software\DA-Royal-Xpress" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\DA-Royal-Xpress" "DisplayName" "D.A ROYAL XPRESS Enterprise Receipt & Financial Management System"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\DA-Royal-Xpress" "UninstallString" "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\DA-Royal-Xpress" "DisplayIcon" "$INSTDIR\D.A ROYAL XPRESS.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\DA-Royal-Xpress" "Publisher" "Amponsah Dennis, MIT"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\DA-Royal-Xpress" "DisplayVersion" "1.0.0"

  CreateDirectory "$SMPROGRAMS\D.A ROYAL XPRESS"
  CreateShortcut "$SMPROGRAMS\D.A ROYAL XPRESS\D.A ROYAL XPRESS.lnk" "$INSTDIR\D.A ROYAL XPRESS.exe"
  CreateShortcut "$SMPROGRAMS\D.A ROYAL XPRESS\Uninstall.lnk" "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\D.A ROYAL XPRESS.lnk" "$INSTDIR\D.A ROYAL XPRESS.exe"
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\D.A ROYAL XPRESS.lnk"
  Delete "$SMPROGRAMS\D.A ROYAL XPRESS\D.A ROYAL XPRESS.lnk"
  Delete "$SMPROGRAMS\D.A ROYAL XPRESS\Uninstall.lnk"
  RMDir "$SMPROGRAMS\D.A ROYAL XPRESS"

  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\DA-Royal-Xpress"
  DeleteRegKey HKCU "Software\DA-Royal-Xpress"
SectionEnd
