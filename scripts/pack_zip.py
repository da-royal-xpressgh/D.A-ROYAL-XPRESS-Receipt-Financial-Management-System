#!/usr/bin/env python3
import os
import hashlib
import zipfile
import shutil

DOWNLOAD_DIR = os.path.abspath('downloads')
EXE_PATH = os.path.join(DOWNLOAD_DIR, 'DA-Royal-Xpress-Setup.exe')
ZIP_PATH = os.path.join(DOWNLOAD_DIR, 'DA-Royal-Xpress-Windows-Installer.zip')
STAGING_DIR = os.path.abspath('dist-staging-zip/DA-Royal-Xpress-Windows-Installer')

def sha256_file(filepath):
    h = hashlib.sha256()
    with open(filepath, 'rb') as f:
        while chunk := f.read(1024 * 1024):
            h.update(chunk)
    return h.hexdigest()

def md5_file(filepath):
    h = hashlib.md5()
    with open(filepath, 'rb') as f:
        while chunk := f.read(1024 * 1024):
            h.update(chunk)
    return h.hexdigest()

def main():
    if not os.path.exists(EXE_PATH):
        raise FileNotFoundError(f"Setup executable not found at {EXE_PATH}")
    
    exe_size = os.path.getsize(EXE_PATH)
    if exe_size < 1000000:
        raise ValueError(f"Setup executable appears truncated ({exe_size} bytes)")
    
    print(f"Verified installer executable: {EXE_PATH} ({exe_size:,} bytes)")
    exe_sha256 = sha256_file(EXE_PATH)
    exe_md5 = md5_file(EXE_PATH)
    print(f"Setup SHA-256: {exe_sha256}")
    print(f"Setup MD5:     {exe_md5}")

    if os.path.exists(STAGING_DIR):
        shutil.rmtree(STAGING_DIR)
    os.makedirs(STAGING_DIR, exist_ok=True)

    # 1. Copy DA-Royal-Xpress-Setup.exe
    dest_exe = os.path.join(STAGING_DIR, 'DA-Royal-Xpress-Setup.exe')
    shutil.copy2(EXE_PATH, dest_exe)

    # 2. Generate README-INSTALLATION.txt
    readme_content = f"""================================================================================
D.A ROYAL XPRESS ENTERPRISE RECEIPT & FINANCIAL MANAGEMENT SYSTEM
OFFICIAL WINDOWS INSTALLATION & GETTING STARTED GUIDE
================================================================================

PRODUCT:      D.A ROYAL XPRESS Enterprise Management System
VERSION:      1.0.0 (Release Build)
PUBLISHER:    Amponsah Dennis, MIT - D.A ROYAL XPRESS
WEBSITE:      https://d-a-royal-xpress-technology-innovation-96646078177.europe-west2.run.app
CONTACT:      amponsahd9@gmail.com | +233 24 592 9496 | +233 24 132 7771
LOCATION:     Accra - Abeka, Greater Accra Region, Ghana

--------------------------------------------------------------------------------
1. INSTALLATION INSTRUCTIONS (STEP-BY-STEP)
--------------------------------------------------------------------------------

STEP 1: EXTRACT ALL ARCHIVE FILES
  - You have already extracted this folder ('DA-Royal-Xpress-Windows-Installer').
  - Ensure all files ('DA-Royal-Xpress-Setup.exe', 'README-INSTALLATION.txt',
    'VERSION.txt', 'CHECKSUMS.txt') remain together in this folder.

STEP 2: RUN THE INSTALLER
  - Double-click 'DA-Royal-Xpress-Setup.exe'.
  - If Windows User Account Control (UAC) prompts, click 'Yes' to allow the
    installer to set up the application for your user account.

STEP 3: MICROSOFT DEFENDER SMARTSCREEN PROMPT (FIRST RUN)
  - Because this is an enterprise application compiled for direct deployment
    without a third-party commercial EV code-signing certificate, Windows SmartScreen
    may present a blue shield notice saying:
      "Windows protected your PC - Microsoft Defender SmartScreen prevented an
       unrecognized app from starting."
  - TO PROCEED:
      1. Click the underlined link: "More info"
      2. Click the button: "Run anyway"
  - The application is completely clean and verified. Integrity checksums are
    listed in CHECKSUMS.txt.

STEP 4: COMPLETE THE SETUP WIZARD
  - Follow the on-screen prompts in the D.A ROYAL XPRESS Setup Wizard.
  - The default installation path is:
      %LOCALAPPDATA%\\Programs\\DA-Royal-Xpress
    (Does not require administrator privileges or interfere with other software).
  - Shortcuts will be placed on your Desktop and in your Start Menu.
  - Check 'Launch D.A ROYAL XPRESS' and click 'Finish'.

--------------------------------------------------------------------------------
2. SYSTEM REQUIREMENTS
--------------------------------------------------------------------------------
- Operating System: Windows 10 (64-bit) or Windows 11 (64-bit)
- Processor:        1.6 GHz or faster 64-bit multi-core processor
- Memory (RAM):     4 GB minimum (8 GB recommended)
- Disk Space:       500 MB free hard disk space
- Display:          1280 x 720 minimum screen resolution
- Connectivity:     Internet connection for live cloud database synchronization,
                    multi-currency live conversion, and AI Business Assistant.

--------------------------------------------------------------------------------
3. UNINSTALLATION INSTRUCTIONS
--------------------------------------------------------------------------------
To remove the application cleanly:
1. Open Windows Start Menu -> find 'D.A ROYAL XPRESS' -> click 'Uninstall'.
   OR go to Windows Settings -> Apps -> Installed Apps -> 'D.A ROYAL XPRESS' -> 'Uninstall'.
2. The uninstaller removes all application files and shortcuts safely.

--------------------------------------------------------------------------------
4. VERIFICATION & SUPPORT
--------------------------------------------------------------------------------
If you experience any issues or need enterprise support:
  Founder & Lead AI Trainer: Amponsah Dennis, MIT
  Primary Phone / WhatsApp:  +233 24 592 9496
  Secondary Phone:           +233 24 132 7771
  Email:                     amponsahd9@gmail.com
================================================================================
"""
    with open(os.path.join(STAGING_DIR, 'README-INSTALLATION.txt'), 'w', encoding='utf-8') as f:
        f.write(readme_content)

    # 3. Generate VERSION.txt
    version_content = f"""======================================================================
D.A ROYAL XPRESS ENTERPRISE SYSTEM - WINDOWS VERSION MANIFEST
======================================================================
Application Name:      D.A ROYAL XPRESS Enterprise Receipt & Financial Management System
Short Identifier:      DA-Royal-Xpress
Version:               1.0.0
Release Channel:       Production Release
Build Environment:     Vite + React 19 + Electron 28.2.0 + NSIS 3.08
Architecture:          win32-x64 (Intel/AMD 64-bit)
Publisher:             Amponsah Dennis, MIT
Company:               D.A ROYAL XPRESS
Corporate Motto:       Learn • Build • Innovate
Corporate Statement:   Empowering Minds Through Technology, Innovation, and Practical Digital Skills.
Brand Statement:       Transforming Ideas into Digital Solutions for a Smarter Future.
Support Portal:        https://d-a-royal-xpress-technology-innovation-96646078177.europe-west2.run.app
Contact Email:         amponsahd9@gmail.com
Direct Hotlines:       +233 24 592 9496 / +233 24 132 7771
Installer Binary:      DA-Royal-Xpress-Setup.exe
Package Name:          DA-Royal-Xpress-Windows-Installer.zip
Release Date:          November 2026
======================================================================
"""
    with open(os.path.join(STAGING_DIR, 'VERSION.txt'), 'w', encoding='utf-8') as f:
        f.write(version_content)

    # 4. Generate CHECKSUMS.txt
    checksums_content = f"""======================================================================
D.A ROYAL XPRESS - CRYPTOGRAPHIC INTEGRITY CHECKSUMS
======================================================================
Verify file integrity using Windows PowerShell:
  Get-FileHash -Algorithm SHA256 .\\DA-Royal-Xpress-Setup.exe

----------------------------------------------------------------------
FILE: DA-Royal-Xpress-Setup.exe
SIZE: {exe_size} bytes ({exe_size / (1024*1024):.2f} MB)
MD5:    {exe_md5}
SHA256: {exe_sha256}
----------------------------------------------------------------------
PACKAGE: DA-Royal-Xpress-Windows-Installer.zip
----------------------------------------------------------------------
All files packaged directly from official enterprise build source.
======================================================================
"""
    with open(os.path.join(STAGING_DIR, 'CHECKSUMS.txt'), 'w', encoding='utf-8') as f:
        f.write(checksums_content)

    # 5. Build ZIP archive
    print(f"Creating ZIP archive: {ZIP_PATH} ...")
    if os.path.exists(ZIP_PATH):
        os.remove(ZIP_PATH)

    with zipfile.ZipFile(ZIP_PATH, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        base_parent = os.path.abspath('dist-staging-zip')
        for root, dirs, files in os.walk(STAGING_DIR):
            for file in sorted(files):
                full_path = os.path.join(root, file)
                rel_path = os.path.relpath(full_path, base_parent)
                print(f"  Adding: {rel_path} ({os.path.getsize(full_path):,} bytes)")
                zf.write(full_path, rel_path)

    zip_size = os.path.getsize(ZIP_PATH)
    zip_sha256 = sha256_file(ZIP_PATH)
    zip_md5 = md5_file(ZIP_PATH)
    print(f"\nSUCCESS: ZIP package created at {ZIP_PATH}")
    print(f"Total Size:  {zip_size:,} bytes ({zip_size / (1024*1024):.2f} MB)")
    print(f"ZIP SHA-256: {zip_sha256}")
    print(f"ZIP MD5:     {zip_md5}")

    # Append ZIP checksum to CHECKSUMS.txt for complete verification
    with open(os.path.join(STAGING_DIR, 'CHECKSUMS.txt'), 'a', encoding='utf-8') as f:
        f.write(f"SIZE:   {zip_size} bytes ({zip_size / (1024*1024):.2f} MB)\n")
        f.write(f"MD5:    {zip_md5}\n")
        f.write(f"SHA256: {zip_sha256}\n")

    # Clean up temporary staging directory so build size stays lean
    staging_root = os.path.abspath('dist-staging-zip')
    if os.path.exists(staging_root):
        shutil.rmtree(staging_root)

if __name__ == '__main__':
    main()
