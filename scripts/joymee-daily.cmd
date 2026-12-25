@echo off
REM AUS Realtor - joymee kunlik avtomatik yangilash (scrape + import).
REM Windows Task Scheduler kuniga 1 marta ishga tushiradi.
REM Qo'lda sinash uchun shu faylni ikki marta bosing.
cd /d "C:\Users\abduv\Desktop\ForHumo.uz"
if not exist "scripts\joymee-out" mkdir "scripts\joymee-out"
echo [%date% %time%] START scrape >> "scripts\joymee-out\daily.log"
call npx tsx scripts/joymee-scrape.mts --deal sale >> "scripts\joymee-out\daily.log" 2>&1
if errorlevel 1 goto fail
echo [%date% %time%] START import >> "scripts\joymee-out\daily.log"
call npx tsx scripts/joymee-import.mts >> "scripts\joymee-out\daily.log" 2>&1
if errorlevel 1 goto fail
echo [%date% %time%] DONE >> "scripts\joymee-out\daily.log"
exit /b 0
:fail
echo [%date% %time%] XATO - import qilinmadi, eski baza joyida >> "scripts\joymee-out\daily.log"
exit /b 1
