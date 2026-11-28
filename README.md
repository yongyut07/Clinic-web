# Clinic No Login — สำหรับข้อมูลสมมติเท่านั้น
ใช้ตารางเดิมทั้ง 5 ตาราง ไม่ต้องสร้างใหม่ ตรวจสอบว่า PatientID และ DoctorID มี default หรือ trigger สร้างรหัส และ ID แบบตัวเลขเป็น identity ตามภาพ หากไม่มี default ให้ตั้งก่อนบันทึกผู้ป่วยหรือแพทย์ใหม่
1. ตรวจสอบว่าฐานข้อมูลไม่มีข้อมูลจริง ก่อนรัน demo-only.sql ใน SQL Editor (เปิดสิทธิ์สาธารณะ)
2. npm install และ npm run dev ในโฟลเดอร์นี้
3. Vercel: Vite, npm run build, dist; ตั้ง environment variables ตาม .env (publishable key เท่านั้น)
หากมีคิวซ้ำเดิม SQL จะ rollback ให้แก้คิวซ้ำก่อนรันใหม่ ไม่ได้ทดสอบกับฐานข้อมูลจริง
