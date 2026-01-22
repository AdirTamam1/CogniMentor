
scrcpy --start-app=com.anonymous.cognimentorrn --new-display=1920x1200/206 --max-fps=60 --no-vd-system-decorations --select-usb --turn-screen-off --stay-awake --no-power-on
npm run android
maestro test .maestro/


REM let me unlock the android from the PC - close it's window to start the tablet emulator using phone resources
REM l-alt+o to turn off the physical display
scrcpy --select-usb && scrcpy --start-app=com.anonymous.cognimentorrn --new-display=1920x1200/206 --max-fps=60 --no-vd-system-decorations --select-usb --turn-screen-off --stay-awake --no-power-on

REM tablet emulator using phone resources
scrcpy --start-app=com.anonymous.cognimentorrn --new-display=1920x1200/206 --max-fps=60 --no-vd-system-decorations --select-usb --turn-screen-off --stay-awake --no-power-on
REM for the expo go:
--start-app=host.exp.exponent

npm run android

npx expo run:android

REM tablet emulator using Android studio's VM
C:\Users\zohr5\AppData\Local\Android\Sdk\emulator\emulator.exe -no-boot-anim -avd Samsung_Galaxy_Tab_A9
REM add to cold boot
-no-snapshot-load


REM until we get our hands on the physical tablet


REM add updates to native dev build
npx expo prebuild

REM delete & install clean native dev build
npx expo prebuild --clean




REM ?
npx expo install expo-dev-client
eas build --local

REM https://docs.expo.dev/guides/local-app-development/#local-app-compilation
REM https://docs.expo.dev/deploy/build-project/#production-builds-locally