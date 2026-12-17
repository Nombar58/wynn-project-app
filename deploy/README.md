# คู่มือนำ Wynn Sales Tracker ขึ้น Hosting

แอปนี้เป็น **Node.js (Next.js 15) + MySQL** จึงต้องใช้ Hosting ที่รัน Node.js ได้ เช่น VPS / Cloud server (Ubuntu, AlmaLinux) หรือ cPanel ที่มีเมนู **Setup Node.js App** ส่วน Shared hosting ที่รองรับแค่ PHP ใช้ไม่ได้

| ต้องมี | เวอร์ชัน |
|---|---|
| Node.js | **20 ขึ้นไป** (แนะนำ 22 LTS) |
| MySQL / MariaDB | MySQL 8 หรือ MariaDB 10.5+ |
| HTTPS | จำเป็นในการใช้งานจริง (การล็อกอินใช้คุกกี้แบบ HTTPS-only) |

---

## 1. ฐานข้อมูล

สร้างฐานข้อมูลเปล่าและผู้ใช้บน Hosting ก่อน (cPanel → *MySQL Databases*) โดยใช้ **utf8mb4** แล้วเลือก **อย่างใดอย่างหนึ่ง**:

| ไฟล์ | ใช้เมื่อ | เนื้อหา |
|---|---|---|
| `database/wynn_sales_full.sql` | ต้องการย้าย **ข้อมูลปัจจุบันทั้งหมด** ขึ้นไป | ตารางทั้งหมด + งาน 183 รายการ, ลูกค้า, ใบเสนอราคา, ปัญหา, ผู้ใช้ทุกคน (รหัสผ่านเดิม), เป้าหมาย |
| `database/schema_with_starter.sql` | ต้องการเริ่ม **ระบบเปล่า** | ตารางทั้งหมด + บริษัท 4 แห่ง + เป้าหมาย + ผู้ดูแล `admin@wynn.local` / `changeme123` (บังคับเปลี่ยนรหัสครั้งแรก) |

**นำเข้า** — phpMyAdmin → เลือกฐานข้อมูล → *Import* → เลือกไฟล์ → Go หรือผ่าน SSH:

```bash
mysql -u DB_USER -p DB_NAME < wynn_sales_full.sql
```

> - ทั้งสองไฟล์มีประวัติ migration อยู่แล้ว ภายหลังจึงอัปเดตโครงสร้างด้วย `npx prisma migrate deploy` ได้ทันที
> - ไฟล์ถูกแก้ให้ใช้ชื่อตารางตัวพิมพ์ถูกต้อง (`Job`, `Customer` …) ซึ่งจำเป็นบนเซิร์ฟเวอร์ Linux
> - **`wynn_sales_full.sql` มีข้อมูลจริงและรหัสผ่าน (แบบเข้ารหัส) — ห้ามแชร์ / ไม่ได้อยู่ใน Git** ลบออกจากเซิร์ฟเวอร์หลังนำเข้าเสร็จ
> - สร้างไฟล์ใหม่จากข้อมูลล่าสุดได้ทุกเมื่อด้วย `npm run db:export` (ต้องมี `mysqldump`)

---

## 2. ไฟล์ตั้งค่า `.env`

สร้างไฟล์ `.env` บนเซิร์ฟเวอร์ (คัดลอกจาก `.env.example`):

```env
DATABASE_URL="mysql://DB_USER:DB_PASSWORD@localhost:3306/DB_NAME"
SESSION_SECRET="สุ่มยาว 64 ตัวอักษร"
CRON_SECRET="สุ่มอีกชุด"
NODE_ENV="production"
PORT=3000
```

- สุ่ม secret ด้วย: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- รหัสผ่านฐานข้อมูลที่มีอักขระพิเศษต้อง encode เช่น `@` → `%40`, `#` → `%23`
- **อย่าใช้ SESSION_SECRET เดียวกับเครื่อง dev** (ถ้าเปลี่ยน ทุกคนจะต้องล็อกอินใหม่ — ปกติ)
- cPanel *Setup Node.js App* มีช่อง Environment variables ให้กรอกแทนไฟล์ `.env` ได้

---

## 3. ติดตั้งแอป — เลือกวิธี A, B หรือ C

### วิธี A: อัปโหลดชุดที่ build แล้ว (ง่ายสุด ไม่ต้อง build บนเซิร์ฟเวอร์)

บนเครื่องนี้:

```bash
npm run build:standalone
```

จะได้โฟลเดอร์ **`deploy/release/`** (มี `server.js`, ไฟล์หน้าเว็บ, โลโก้, Prisma สำหรับ Linux, ไฟล์ PM2) → อัปโหลดทั้งโฟลเดอร์ขึ้นเซิร์ฟเวอร์ แล้ว:

```bash
cd /path/to/release
cp .env.example .env    # แล้วแก้ค่าตามข้อ 2
node server.js          # ทดสอบ → เปิด http://SERVER_IP:3000
```

- **cPanel Setup Node.js App:** Application root = โฟลเดอร์ release, Application startup file = `server.js`, ใส่ env ตามข้อ 2 → *Start*
- ชุดนี้มี Prisma engine สำหรับ Ubuntu/Debian และ AlmaLinux/CloudLinux อยู่แล้ว

### วิธี B: build บนเซิร์ฟเวอร์จาก GitHub (VPS ที่มี SSH)

```bash
git clone https://github.com/Nombar58/wynn-project-app.git
cd wynn-project-app
git checkout feat/sales-tracker      # หรือ master หลัง merge
cp .env.example .env                 # แก้ค่าตามข้อ 2
npm ci                               # postinstall จะรัน prisma generate ให้
npx prisma migrate deploy            # ข้ามได้ถ้านำเข้าไฟล์ .sql แล้ว (จะตอบว่าไม่มีอะไรต้องทำ)
npm run build
npm start                            # = node server.js
```

### วิธี C: Plesk (Node.js extension) ดึงโค้ดจาก Git

1. **Websites & Domains → Git** → เชื่อม `https://github.com/Nombar58/wynn-project-app.git` branch `feat/sales-tracker` (หรือ `master` หลัง merge) ให้ deploy ลงโฟลเดอร์ของโดเมน เช่น `/dashboard.wynnseger.co.th`
2. **Node.js** ของโดเมน:
   - Node.js Version: **22**
   - Application Root: `/dashboard.wynnseger.co.th` (โฟลเดอร์ที่มี `package.json` และ `server.js`)
   - Application Startup File: `server.js`
   - Application Mode: production
   - **Custom environment variables:** `DATABASE_URL`, `SESSION_SECRET`, `CRON_SECRET` (ตามข้อ 2)
3. กด **NPM install** → รอเสร็จ
4. กด **Run script** → พิมพ์ `build` → รอเสร็จ (1–3 นาที)
5. กด **Restart App** → เปิดโดเมน
6. เปิด SSL: **SSL/TLS Certificates → Let's Encrypt** (ไม่มี HTTPS จะล็อกอินไม่ติด)

อัปเดตครั้งต่อไป: Git → *Pull* → **NPM install** → **Run script `build`** → **Restart App**
ถ้ามี migration ใหม่: Run script → `db:deploy`

> ถ้าหน้าเว็บขึ้น "No production build found" ใน Logs แปลว่ายังไม่ได้ Run script `build`

> ใช้ `npx prisma migrate deploy` เท่านั้นบน production — **ห้ามใช้** `migrate dev` / `migrate reset` / `npm run db:seed` (seed จะ **ลบข้อมูลทั้งหมด**แล้วโหลดจาก Sheet ใหม่)

---

## 4. ให้แอปรันตลอดเวลา (VPS) — PM2

```bash
npm i -g pm2
pm2 start ecosystem.config.cjs          # วิธี A (ในโฟลเดอร์ release)
# วิธี B: pm2 start deploy/ecosystem.config.cjs  (รันจากโฟลเดอร์โปรเจกต์)
pm2 save && pm2 startup                 # เปิดอัตโนมัติหลังรีบูต
pm2 logs wynn-sales                     # ดู log
```

(Plesk / cPanel Node.js App ดูแลเรื่องนี้ให้เอง ไม่ต้องใช้ PM2)

---

## 5. โดเมน + HTTPS (VPS) — Nginx

```nginx
server {
    server_name sales.example.com;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

แล้วออกใบรับรองฟรี: `sudo certbot --nginx -d sales.example.com`

> ถ้าต้องทดสอบผ่าน `http://` ชั่วคราว (ยังไม่มี SSL) การล็อกอินจะไม่ติด — ใส่ `COOKIE_SECURE="false"` ใน `.env` ชั่วคราว แล้ว **ลบออกเมื่อมี HTTPS**

---

## 6. แจ้งเตือนรายวัน (แนะนำ)

แอปสร้างแจ้งเตือนเองเมื่อมีคนเปิดใช้งาน (ไม่เกินชั่วโมงละครั้ง) แต่ถ้าอยากให้แจ้งเตือนสดทุกเช้าแม้ไม่มีใครเข้า ให้ตั้ง Cron (cPanel → *Cron Jobs* หรือ `crontab -e`):

```cron
0 7 * * * curl -s -X POST -H "x-cron-secret: ค่า_CRON_SECRET" https://sales.example.com/api/cron/notifications
```

---

## 7. ตรวจหลังขึ้นระบบ

- [ ] เปิดหน้าเว็บผ่าน HTTPS แล้วเห็นหน้าเข้าสู่ระบบพร้อมโลโก้และฟอนต์ไทยไม่มีหัว
- [ ] ล็อกอินได้ และกดรีเฟรชแล้วยังอยู่ในระบบ
- [ ] หน้า งาน / ลูกค้า / แดชบอร์ด แสดงตัวเลขตรงกับเครื่องเดิม
- [ ] (ถ้าใช้ starter) เปลี่ยนรหัส admin และสร้างผู้ใช้ Sale Eng. ในหน้าตั้งค่า
- [ ] ลบไฟล์ `.sql` ออกจากเซิร์ฟเวอร์

## 8. อัปเดตเวอร์ชันภายหลัง

- วิธี A: `npm run build:standalone` → อัปโหลด `deploy/release/` ทับ (เก็บ `.env` เดิมไว้) → `npx prisma migrate deploy` ถ้ามี migration ใหม่ → restart
- วิธี B: `git pull && npm ci && npx prisma migrate deploy && npm run build && pm2 restart wynn-sales`

**สำรองข้อมูล:** `mysqldump -u DB_USER -p DB_NAME > backup-$(date +%F).sql` (แนะนำตั้ง Cron วันละครั้ง)
