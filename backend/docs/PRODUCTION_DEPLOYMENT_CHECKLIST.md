# آماده‌سازی و انتشار INKORA روی Cloudflare

این سند برای استقرار دستی و محلی است. هیچ دستور یا تنظیم در این سند عملیات Remote را اجرا نمی‌کند؛ بخش‌های دارای `--remote` فقط بعد از دریافت اجازه صریح اجرا شوند.

## وضعیت آماده و واقعی پروژه

| مورد | مقدار/وضعیت فعلی |
|---|---|
| Repository | `alibabaeeamin50-tech/inkora` |
| Worker name در configuration فعلی | `inkora-api` |
| Worker entry point | `backend/src/index.ts` |
| D1 binding | `DB` |
| Local D1 name (`local` env) | `inkora-local` |
| Local D1 ID | `local-placeholder`؛ شناسه واقعی نیست |
| Production D1 name | `inkora-production` |
| Production D1 ID | `ab8b08e2-f921-46cb-af18-e53fe0e55a43` |
| R2 binding در محیط `local` | `FILES` |
| Local R2 bucket | `inkora-private-local` |
| Production R2 | فعلاً تعریف نشده؛ R2 حساب فعال نیست و هیچ Bucket ساخته نشود |
| وضعیت پیوست آنلاین Production | غیرفعال؛ Health مقدار `storage.fileAttachments: false` می‌دهد |
| API base URL | نامشخص |
| GitHub Pages origin واقعی | `https://alibabaeeamin50-tech.github.io` |
| GitHub Pages app origin | `https://alibabaeeamin50-tech.github.io/inkora/` |
| Vite base path | `/inkora/` |
| Frontend env name | فقط `VITE_API_BASE_URL` |
| API prefix | `/api/v1` |

شناسه D1 بالا همان شناسه‌ای است که در تنظیمات Production ثبت شده است. این محیط دسترسی Remote نداشته و هیچ بررسی حساب/دیتابیس Remote انجام نشده؛ پیش از Deploy باید `wrangler d1 list` را اجرا کرده و تطبیق نام و شناسه را دستی تأیید کنید.

## Migrationهای Production

وضعیت Migrationهای Remote بررسی نشده است. Migrationهای 0001 تا 0006 در مخزن موجودند. Migration 0006 کد یکتای جامعه و ثبت درخواست‌کنندهٔ پیوند مشاوره را اضافه می‌کند؛ نسخهٔ Worker جدید به این ستون‌ها نیاز دارد. قبل از Deploy باید وضعیت tracking را فقط‌خواندنی بررسی و، با اجازهٔ صریح، migrationهای pending را اعمال کنید.

ترتیب اجرا:

1. `backend/migrations/0001_initial.sql`
2. `backend/migrations/0002_communication.sql`
3. `backend/migrations/0003_study_and_chat.sql`
4. `backend/migrations/0004_supabase_auth.sql`
5. `backend/migrations/0005_community_role_change.sql`
6. `backend/migrations/0006_community_codes.sql`

Migrationها روی D1 Local تست شده‌اند. هیچ Migration مخرب حذف یا جایگزینی جدول شامل نمی‌شود.

## متغیرها و Secrets

### متغیرهای Wrangler

| نام | کاربرد | مقدار فعلی Local | مقدار Production |
|---|---|---|---|
| `APP_ORIGINS` | Originهای مجاز CORS | `http://localhost:5173,http://127.0.0.1:5173` | `https://alibabaeeamin50-tech.github.io` |
| `SESSION_TTL_DAYS` | عمر نشست | `14` | `14` |
| `MAX_UPLOAD_BYTES` | سقف هر فایل | `10485760` | `10485760`؛ پیوست‌ها تا زمان فعال‌شدن Storage غیرفعال‌اند |
| `MAX_USER_FILES` | سقف فایل گزارش هر کاربر | `50` | `50` |

### Secretها

| نام | کاربرد | محل تنظیم |
|---|---|---|
| `BOOTSTRAP_ADMIN_KEY` | فقط ایجاد اولین مدیر اولیه | Wrangler Secret در environment `production` |

این Secret در Git، Wrangler vars، VITE و GitHub Pages قرار نمی‌گیرد. پس از ساخت مدیر، Secret با حذف یا تغییر غیرفعال می‌شود.

## Requirementهای Cloudflare

- Wrangler نصب‌شده در پروژه: `4.175.0`
- D1 و Worker باید با بررسی داشبورد/خروجی Cloudflare و هزینه احتمالی ایجاد شوند. R2 در حال حاضر به‌دلیل خطای فعال‌سازی حساب در دسترس نیست؛ برای راه‌اندازی این مرحله R2 یا Billing را فعال نکنید.
- در هیچ مرحله‌ای بدون تأیید کاربر Billing/Plan تغییر داده نشود.
- Workers/D1 ممکن است پس از عبور از محدودیت رایگان هزینه داشته باشند؛ پیش از ایجاد، نام و نوع منبع را ثبت کن.

## دستورهای PowerShell — فقط با اجازه صریح

همه دستورات از پوشه Repository اجرا شوند مگر اشاره دیگری باشد.

### ۱. ورود به Cloudflare

```powershell
cd E:\inkora\backend
npx wrangler login
npx wrangler whoami
```

خروجی حساب را تأیید کن. این مرحله فقط احراز هویت Wrangler است.

### ۲. تأیید D1 Production موجود

دیتابیس `inkora-production` از قبل در تنظیمات Production ثبت شده است؛ دیتابیس دیگری نسازید. پس از ورود مجاز به Cloudflare، نام و شناسه را بررسی کنید:

```powershell
npx wrangler d1 list
```

مقدار مورد انتظار: `inkora-production`، ID برابر `ab8b08e2-f921-46cb-af18-e53fe0e55a43` و binding برابر `DB`. اگر نام و شناسه با خروجی تطبیق ندارند، پیش از هر عملیات Remote متوقف شوید. این بررسی از محیط فعلی اجرا نشده است.

این دستور فقط فهرست منابع حساب را می‌خواند؛ در این مرحله اجرا نشده است. دیتابیس Production در پیکربندی موجود است و نباید دوباره ساخته شود.

### ۳. وضعیت R2 در Production

در وضعیت فعلی هیچ دستور ساخت Bucket یا افزودن binding `FILES` اجرا نکنید. `backend/wrangler.jsonc` عمداً برای Production فاقد R2 است و Worker بدون آن اجرا می‌شود. گزارش‌های متنی فعال می‌مانند؛ Upload/Download/Delete پیوست‌ها با خطای استاندارد `FILE_STORAGE_UNAVAILABLE` (HTTP 503) غیرفعال هستند. R2 محلی در محیط مستقل `local` حفظ شده است.

### ۴. تنظیم APP_ORIGINS و متغیرهای Production

پیش از deploy، مقادیر موجود در `env.production.vars` را با تنظیمات زیر تطبیق دهید؛ در پیکربندی فعلی این مقادیر از قبل همین هستند.

نمونه فقط پس از تأیید API URL و دامنه:

```jsonc
"vars": {
  "APP_ORIGINS": "https://alibabaeeamin50-tech.github.io",
  "SESSION_TTL_DAYS": "14",
  "MAX_UPLOAD_BYTES": "10485760",
  "MAX_USER_FILES": "50"
}
```

Origin با مسیر `/inkora/` نیست؛ CORS Origin برابر origin بَرگ است: scheme + host بدون مسیر.

### ۵. اجرای Migrationهای Remote

این محیط وضعیت Remote را بررسی نکرده است. فقط پس از تطبیق نام و Database ID و دریافت اجازهٔ صریح، وضعیت tracking و جدول‌ها را بخوانید:

```powershell
npx wrangler d1 migrations list DB --remote --env production
npx wrangler d1 execute DB --remote --env production --command="SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;"
```

Migrationهای مورد انتظار این نسخه `0001_initial.sql` تا `0006_community_codes.sql` هستند. فقط پس از بازبینی وضعیت و اجازهٔ صریح می‌توان migrationهای ثبت‌نشده را اجرا کرد:

```powershell
npx wrangler d1 migrations apply DB --remote --env production
```

این command migrationهای ثبت‌نشده را به ترتیب از پوشه `migrations` اجرا می‌کند. اجرای Migration در این مرحله انجام نشده است. اگر جدول‌های پروژه موجودند ولی tracking آن‌ها نیست، قبل از apply متوقف شوید؛ اجرای مجدد بدون tracking تضمین‌شده و بی‌خطا نیست.

### ۶. تنظیم Secret

یک کلید تصادفی طولانی با Password Manager یا ابزار محرمانه تولید کن. مقدار واقعی را در Shell history، فایل، Git یا مستند نگه ندار.

```powershell
npx wrangler secret put BOOTSTRAP_ADMIN_KEY --env production
```

Wrangler مقدار را تعاملی دریافت می‌کند. مقدار را در PowerShell، فایل، Git یا log وارد/ذخیره نکنید. برای بررسی نام Secretها بدون نمایش مقدار:

```powershell
npx wrangler secret list --env production
```

### ۷. انتشار Worker

ترتیب نهایی:

```powershell
cd E:\inkora\backend
npx wrangler deploy --dry-run --env production
npx wrangler deploy --env production
```

فقط بعد از تأیید خروجی dry-run، `deploy` اجرا شود.

خروجی Worker URL را دریافت کن، معمولاً به شکل زیر است:

```text
https://inkora-api.<ACCOUNT_SUBDOMAIN>.workers.dev
```

این شناسه واقعی قبل از ادامه بخوانده شود.

### ۸. تعیین API Base URL و GitHub Variable

API client مسیرهای نسبی را بعد از رشته API Base می‌سازد؛ مقدار نهایی باید شامل `/api/v1` باشد:

```text
https://<ACTUAL-WORKER-DOMAIN>/api/v1
```

مثال workers.dev فقط زمانی معتبر است که Worker واقعی روی آن منتشر شده باشد:

```text
https://inkora-api.<account-subdomain>.workers.dev/api/v1
```

این مقدار در GitHub Settings > Secrets and variables > Actions > Variables به نام `VITE_API_BASE_URL` ذخیره شود. نام قدیمی یا جایگزین استفاده نشود.

## ترتیب دقیق استقرار Production

1. ورود حساب با `npx wrangler login`
2. تأیید حساب با `npx wrangler whoami`
3. تأیید D1 موجود با `wrangler d1 list`؛ نام و ID باید با فایل تنظیمات تطبیق داشته باشند
4. بررسی وضعیت Migrationها و schema؛ اجرای Migration فقط پس از تأیید Remote جداگانه
5. حفظ پیکربندی Production بدون R2؛ عدم ساخت Bucket یا فعال‌سازی Billing
6. تنظیم `BOOTSTRAP_ADMIN_KEY` با Wrangler Secret فقط بلافاصله پیش از ایجاد مدیر
7. اجرای `npx wrangler deploy --dry-run --env production` و بررسی bindingها
8. انتشار Worker فقط پس از تأیید صریح با `npx wrangler deploy --env production`
9. ثبت URL نهایی Worker که Wrangler در خروجی Deploy چاپ می‌کند
10. بررسی Health؛ انتظار `ok: true`, `database.connected: true`, `storage.fileAttachments: false`
11. ایجاد اولین مدیر از مسیر HTTPS و سپس حذف Bootstrap Secret
12. آزمایش ثبت‌نام/ورود و گزارش متنی و پیام متنی چت
13. تأیید پاسخ 503 استاندارد برای مسیرهای پیوست
14. تنظیم GitHub Repository Variable و انتشار مستقل GitHub Pages
15. آزمایش cross-origin در مرورگر واقعی

## آزمایش پس از انتشار

### Worker Health

```powershell
Invoke-RestMethod "https://<ACTUAL-WORKER-DOMAIN>/api/v1/health"
```

موارد مورد انتظار:

- پاسخ `ok: true`
- `database.connected: true`؛ این بررسی با `SELECT 1` انجام می‌شود و هیچ شناسه یا اطلاعات اتصال D1 را افشا نمی‌کند.
- در نبود R2، `storage.fileAttachments: false`
- CORS برای GitHub Pages
- عدم ورود به داده private بدون Authorization
- ورود، خروج و نقش مدیر
- ایجاد/ارسال/رد/تأیید/resubmit گزارش
- گزارش متنی و پیام متنی چت بدون R2
- Upload/Download/Delete فایل باید تا فعال‌سازی یک Storage واقعی با HTTP 503 و کد `FILE_STORAGE_UNAVAILABLE` پاسخ داده شود

### Bootstrap مدیر اولیه

مسیر دقیق `POST /api/v1/admin/bootstrap` است. endpoint هدر `X-Bootstrap-Key` را با Secret محیط Production تطبیق می‌دهد و فقط زمانی مدیر را درج می‌کند که هنوز هیچ حسابی با role برابر `admin` وجود نداشته باشد. درج با یک statement شرطی D1 انجام می‌شود تا درخواست‌های هم‌زمان نتوانند بیش از یک مدیر اولیه بسازند.

این مسیر از rate limiter مشترک D1 استفاده می‌کند: حداکثر ۵ درخواست در هر ساعت برای هر IP؛ تلاش ناموفق و درخواست تکراری نیز حساب می‌شود. درخواست ششم در پنجرهٔ زمانی پاسخ `429 RATE_LIMITED` می‌گیرد و `Retry-After` برمی‌گرداند. پاسخ‌های مهم: کلید اشتباه یا تنظیم‌نشده `403 FORBIDDEN`، ورودی نامعتبر `400 VALIDATION_ERROR` بدون بازتاب مقادیر ورودی، وجود مدیر `409 BOOTSTRAP_CLOSED`، ایمیل تکراری `409 EMAIL_EXISTS` و خطای غیرمنتظرهٔ سرور `500 INTERNAL_ERROR`. پاسخ HTTP جزئیات داخلی یا D1 را افشا نمی‌کند.

خطاهای غیرمنتظره پس از انتشار نسخهٔ تشخیصی، به‌صورت Structured Log محدود ثبت می‌شوند. فیلدهای خطای داخلی فقط `event`, `stage`, `requestId`, `errorName`, `errorMessage` هستند و `errorMessage` از دسته‌های امن/شناخته‌شده ساخته می‌شود؛ متن خام Exception ثبت نمی‌شود. رد شدن کلید رویداد `bootstrap_guard_rejected` با فیلدهای `event`, `stage`, `requestId`, `secretPresent`, `headerReceived`, `headerLengthBytes`, `matchesSecret` دارد. مقدار Secret یا Header هرگز log نمی‌شود. کلید Bootstrap، رمز، hash، salt، ایمیل، بدنهٔ درخواست، token و IP خام در log قرار نمی‌گیرند. خطای limiter رویداد جداگانهٔ `bootstrap_rate_limit_failure` با stage برابر `rate_limit` دارد؛ خطاهای مراحل Route با `bootstrap_failure` ثبت می‌شوند. پاسخ‌های ۵۰۰ و رد Guard هدر `X-Request-ID` دارند تا با رویداد متناظر تطبیق داده شوند.

برای مشاهدهٔ زندهٔ رویدادها در PowerShell (پس از Deploy نسخهٔ تشخیصی و فقط با اجازهٔ صریح Deploy):

```powershell
Set-Location E:\inkora\backend
npx wrangler tail inkora-api-production --format json
```

همچنین می‌توان در Cloudflare Dashboard به **Workers & Pages → inkora-api-production → Logs/Tail** رفت و رویدادهای `bootstrap_guard_rejected`, `bootstrap_failure` یا `bootstrap_rate_limit_failure` را فیلتر کرد. این تغییرات هنوز به Production منتشر نشده‌اند؛ تا قبل از Deploy نسخهٔ جدید، Worker فعلی این تشخیص‌ها را log نمی‌کند.

پس از ایجاد اولین مدیر، تلاش مجدد با پاسخ `409 BOOTSTRAP_CLOSED` رد می‌شود؛ با این حال Secret را همان لحظه حذف کنید:

```powershell
npx wrangler secret delete BOOTSTRAP_ADMIN_KEY --env production
```

تنظیم Secret (تعامل امن و بدون قرار دادن مقدار در command history):

```powershell
npx wrangler secret put BOOTSTRAP_ADMIN_KEY --env production
```

پس از Deploy، URL چاپ‌شده توسط Wrangler را وارد کنید. دستور زیر کلید و گذرواژه را به‌صورت SecureString می‌گیرد و آن‌ها را در command history یا فایل نمی‌نویسد؛ درخواست فقط از HTTPS ارسال می‌شود. از گذرواژه حداقل ۱۲ کاراکتری استفاده کنید و هیچ حساب آزمایشی در Production نسازید.

```powershell
$ApiBaseUrl = "https://<ACTUAL-WORKER-DOMAIN>/api/v1"
$AdminEmail = Read-Host "Admin email"
$DisplayName = Read-Host "Admin display name"
$BootstrapSecure = Read-Host "Bootstrap key" -AsSecureString
$AdminPasswordSecure = Read-Host "Initial admin password" -AsSecureString
$BootstrapPtr = [IntPtr]::Zero
$PasswordPtr = [IntPtr]::Zero
try {
    $BootstrapPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($BootstrapSecure)
    $PasswordPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($AdminPasswordSecure)
    $BootstrapKey = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($BootstrapPtr)
    $AdminPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($PasswordPtr)
    $Body = @{ email = $AdminEmail; displayName = $DisplayName; password = $AdminPassword } | ConvertTo-Json -Compress
    Invoke-RestMethod -Uri "$ApiBaseUrl/admin/bootstrap" -Method Post `
        -Headers @{ "X-Bootstrap-Key" = $BootstrapKey } `
        -ContentType "application/json" -Body $Body
}
finally {
    if ($BootstrapPtr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($BootstrapPtr) }
    if ($PasswordPtr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($PasswordPtr) }
    Remove-Variable BootstrapKey,AdminPassword,Body,BootstrapSecure,AdminPasswordSecure -ErrorAction SilentlyContinue
}
```

پس از دریافت موفقیت `201`، Secret را حذف کنید و فهرست را برای تأیید بررسی کنید:

```powershell
npx wrangler secret delete BOOTSTRAP_ADMIN_KEY --env production
npx wrangler secret list --env production
```

## دامنه، CORS و نشست

- شروع با `workers.dev` برای تست technical مناسب است، اما API روی دامنه متفاوت از GitHub Pages Cross-Origin است.
- CORS محدود به Origin دقیق GitHub Pages و HTTPS باشد.
- API از Bearer در `Authorization` و نه Cookie استفاده می‌کند؛ `credentials: "omit"` و Bearer Design با CORS سازگار است.
- Bearer در `sessionStorage` frontend نگهداری می‌شود؛ XSS می‌تواند آن را بخواند.
- برای ماندگاری امن‌تر، Custom Domain و `HttpOnly; Secure; SameSite` می‌تواند جایگزین گردد، اما این تغییر نیازمند redesign Backend است.
- برای ادامه فعلی، workers.dev + Bearer قابل‌استفاده است؛ استفاده از Cookie روی GitHub Pages دامنه شخص ثالث را این معماری پوشش نمی‌دهد.

## بازگردانی در صورت بروز مشکل

1. انتشار قبل از migration باید متوقف شود؛ Worker قبلی یا نسخه deployment مشخص نگه داشته شود.
2. Migrationهای اجراشده فقط با backup و بررسی جدول مقصد برگردانده شوند؛ `DROP` بدون snapshot ممنوع است.
3. اگر Worker ناموفق است، متغیرها و bindingها بررسی شوند و dry-run قبلی دوباره اجرا شود.
4. اگر CORS ناموفق است، فقط Origin واقعی GitHub Pages به `APP_ORIGINS` اضافه شود.
5. اگر Frontend به API قدیمی وصل است، `VITE_API_BASE_URL` در GitHub Variables اصلاح و Pages دوباره rebuild شود.
6. اگر Secret Bootstrap افشا شود، فوراً Secret تغییر/rotate شود و `BOOTSTRAP_ADMIN_KEY` بعد از ایجاد مدیر حذف شود.
7. اگر R2 یا D1 production مصرف غیرمنتظره دارد، دسترسی Worker موقتاً pause یا route جلوگیری شود و resource settings بررسی شود؛ اطلاعات واقعی حذف نشود مگر با تأیید کتبی.

## کنترل نهایی

- [ ] نام Worker و شناسه D1 واقعی تأیید شد
- [ ] Production بدون binding R2 باقی ماند تا زمانی که Storage واقعاً فعال شود
- [ ] APP_ORIGINS Production تنظیم شد
- [ ] migration Remote فقط روی D1 تأییدشده اجرا شد
- [ ] Bootstrap secret آماده شد
- [ ] Worker deploy شد
- [ ] Health تست شد
- [ ] Register/Login تست شد
- [ ] Report create/edit/submit/resubmit تست شد
- [ ] عملیات فایل با خطای استاندارد 503 در نبود R2 تأیید شد
- [ ] GitHub Variable تنظیم شد
- [ ] GitHub Pages تست شد
- [ ] Bootstrap secret حذف یا rotate شد
