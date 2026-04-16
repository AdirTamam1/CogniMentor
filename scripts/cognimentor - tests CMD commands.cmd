REM 0 setup:
pip install -r server/upload-stage-from-image/requirements.txt

REM 1 opens first to unlock manually, then to close it's window to start the tablet "emulator" using phone resources
scrcpy --select-usb && scrcpy --start-app=com.anonymous.cognimentorrn --new-display=1920x1200/206 --max-fps=60 --select-usb --turn-screen-off --stay-awake --no-power-on
--no-vd-system-decorations
REM for the expo go:
--start-app=host.exp.exponent
REM l-alt+o to turn off the physical display

REM 1 tablet emulator using Android studio's VM
C:\Users\zohr5\AppData\Local\Android\Sdk\emulator\emulator.exe -no-boot-anim -avd Samsung_Galaxy_Tab_A9
REM add to cold boot
-no-snapshot-load

REM 2 from PS
cd .\server; npm run build && npm start

REM 3
npm start
REM 3 for re-compiling
npm run android


REM until we get our hands on the physical tablet

REM add updates to native dev build
npx expo prebuild

REM delete & install clean native dev build
npx expo prebuild --clean

REM compile standalone APK
npx expo run:android --variant release


REM todo ?
npx expo install expo-dev-client
eas build --local

REM https://docs.expo.dev/guides/local-app-development/#local-app-compilation
REM https://docs.expo.dev/deploy/build-project/#production-builds-locally