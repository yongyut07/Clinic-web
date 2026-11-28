// 01 — นำเข้า Library
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import './style.css';
// 02 — เชื่อมต่อ Supabase
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
const db = url && key ? createClient(url, key) : null;
const configs = {
    // 03 — ข้อมูลผู้ป่วย
    Patients: ['ข้อมูลผู้ป่วย', 'PatientID', [
        ['FirstName', 'ชื่อ', 'text', 1],
        ['LastName', 'นามสกุล', 'text', 1],
        ['DateofBirth', 'วันเกิด', 'date'],
        ['Gender', 'เพศ', ['ชาย', 'หญิง', 'อื่นๆ']],
        ['Phone', 'โทรศัพท์'],
        ['Address', 'ที่อยู่']
    ]],
    // 04 — ข้อมูลแพทย์
    Doctors: ['ข้อมูลแพทย์', 'DoctorID', [
        ['DoctorName', 'ชื่อแพทย์', 'text', 1],
        ['Specialization', 'ความเชี่ยวชาญ'],
        ['Phone', 'โทรศัพท์']
    ]],
    // 05 — นัดหมาย
    Appointments: ['นัดหมาย', 'AppointmentID', [
        ['PatientID', 'ผู้ป่วย', 'patient', 1],
        ['DoctorID', 'แพทย์', 'doctor', 1],
        ['AppointmentDate', 'วันที่นัด', 'date', 1],
        ['AppointmentTime', 'เวลานัด', 'slot', 1],
        ['Reason', 'เหตุผล'],
        ['Status', 'สถานะ', ['นัดหมาย', 'ยืนยัน', 'ยกเลิก']],
        ['AttendanceStatus', 'การเข้ารับบริการ', ['ยังไม่มา', 'มาแล้ว']],
        ['ContactDate', 'วันที่ติดต่อ', 'datetime-local'],
        ['ContactType', 'ช่องทางติดต่อ'],
        ['ContactNotes', 'บันทึกการติดต่อ'],
        ['NotificationSent', 'แจ้งเตือนแล้ว', 'checkbox']
    ]],
    // 06 — ประวัติการรักษา
    MedicalRecords: ['ประวัติการรักษา', 'RecordID', [
        ['PatientID', 'ผู้ป่วย', 'patient', 1],
        ['DoctorID', 'แพทย์', 'doctor', 1],
        ['VisitDate', 'วันที่รักษา', 'datetime-local', 1],
        ['Symptoms', 'อาการ'],
        ['Diagnosis', 'วินิจฉัย'],
        ['Treatment', 'การรักษา']
    ]]
};
// 07 — เวลาทำการคลินิก
const slots = Array.from({ length: 20 }, (_, i) => `${String(9 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`).filter(x => !x.startsWith('12:'));
const today = () => new Date().toLocaleDateString('en-CA');
// 08 — สถานะของระบบ
function App() {
    const [page, setPage] = useState('Home');
    const [data, setData] = useState({});
    const [form, setForm] = useState({});
    const [selected, setSelected] = useState(null);
    const [search, setSearch] = useState('');
    const [msg, setMessage] = useState('');
    const [busy, setBusy] = useState(false);
    const [queueDoctor, setQueueDoctor] = useState('');
    const [date, setQueueDate] = useState(today());
    const [available, setAvailable] = useState([]);
    const [slotLoading, setSlotLoading] = useState(false);
    const [slotError, setSlotError] = useState('');
    // 09 — ตรวจสอบคิวว่าง
    useEffect(() => {
        let active = true;
        setAvailable([]);
        setSlotError('');
        if (!db || page !== 'Appointments' || !form.DoctorID || !form.AppointmentDate) {
            setSlotLoading(false);
            return;
        }
        setSlotLoading(true);
        const refresh = async () => {
            const { data: rows, error } = await db
                .from('Appointments')
                .select('AppointmentID,AppointmentTime')
                .eq('DoctorID', form.DoctorID)
                .eq('AppointmentDate', form.AppointmentDate);
            if (!active) return;
            if (error) {
                setAvailable([]);
                setSlotError(error.message);
            }
            else {
                setSlotError('');
                setAvailable(slots.filter(s => !rows.some(x => String(x.AppointmentID) !== String(selected) && (x.AppointmentTime || '').slice(0, 5) === s)));
            }
            setSlotLoading(false);
        };
        refresh();
        const timer = setInterval(refresh, 5000);
        return () => {
            active = false;
            clearInterval(timer);
        };
    }, [page, form.DoctorID, form.AppointmentDate, selected]);
    // โหลดข้อมูลจาก Supabase
    async function load() {
        const entries = await Promise.all(Object.entries(configs).map(async ([t, c]) => {
            const { data, error } = await db.from(t).select('*').order(c[1]); if (error)
                throw error; return [t, data];
        }));
        setData(Object.fromEntries(entries));
    }
    useEffect(() => {
        if (db)
            load().catch(e => setMessage(e.message));
    }, []);
    // ล้างฟอร์มและเปลี่ยนหน้า
    function clear() {
        setForm({});
        setSelected(null);
    }
    function go(p) {
        setPage(p);
        clear();
        setSearch('');
        setMessage('');
    }
    const c = configs[page];
    const patient = id => { const p = data.Patients?.find(x => x.PatientID === id); return p ? `${p.PatientID} ${p.FirstName} ${p.LastName}` : id; };
    const doctor = id => data.Doctors?.find(x => x.DoctorID === id)?.DoctorName || id;
    // 10 — บันทึกและแก้ไขข้อมูล
    async function save(e) {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        setMessage('');
        try {
            if (page === 'Appointments') {
                if (slotLoading || slotError || !available.includes((form.AppointmentTime || '').slice(0, 5)))
                    throw Error('กรุณาเลือกเวลาว่างล่าสุด');
            }
            const payload = {};
            for (const [k, , type, required] of c[2]) {
                let v = form[k];
                if (required && !v)
                    throw Error('กรุณากรอกข้อมูลที่จำเป็น');
                if (v !== undefined)
                    payload[k] = v === '' ? null : type === 'datetime-local' ? new Date(v).toISOString() : v;
            }
            const query = selected !== null ? db.from(page).update(payload).eq(c[1], selected) : db.from(page).insert(payload);
            const { error } = await query.select(c[1]).single();
            if (error)
                throw error;
            clear();
            await load();
            setMessage('บันทึกสำเร็จ');
        }
        catch (e) {
            setMessage(e.code === '23505' ? 'ช่วงเวลานี้ถูกจองแล้ว หรือรหัสซ้ำ' : e.message);
        }
        finally {
            setBusy(false);
        }
    }
    // ลบข้อมูล
    async function remove() {
        if (selected === null || busy || !confirm('ยืนยันการลบข้อมูล?')) return;
        setBusy(true);
        try {
            const { error } = await db.from(page).delete().eq(c[1], selected).select(c[1]).single();
            if (error)
                throw error;
            clear();
            await load();
            setMessage('ลบสำเร็จ');
        }
        catch (e) {
            setMessage(e.code === '23503' ? 'ไม่สามารถลบได้ เนื่องจากมีข้อมูลที่เกี่ยวข้อง' : e.message);
        }
        finally {
            setBusy(false);
        }
    }
    if (!db)
        return <main>
            <h1>กรุณาตั้งค่า Supabase</h1>
            <p>กำหนด VITE_SUPABASE_URL และ VITE_SUPABASE_ANON_KEY ตาม README</p>
        </main>;
    // 11–15 — ส่วนแสดงผลเว็บไซต์
    return <div className="layout">
        <aside>
            {/* 11 — เมนูด้านซ้าย */}
            <h2>✚ Blue Clinic</h2>
            <p className="brand-sub">ระบบจัดการคลินิก</p>
            {[['Home', 'หน้าหลัก'], ...Object.entries(configs).map(([k, v]) => [k, v[0]]), ['Queue', 'สรุปคิวแพทย์']].map(([k, v]) => <button key={k} className={page === k ? 'active' : ''} onClick={() => go(k)}>
                {v}
            </button>)}
        </aside>
        <main>
            <div className="eyebrow">CLINIC MANAGEMENT / ระบบบริหารคลินิก</div>
            <h1>
                {c?.[0] || ({ Home: 'ภาพรวมคลินิก', Queue: 'สรุปคิวการนัดหมายแพทย์' })[page]}
            </h1>
            {slotError && page === 'Appointments' && <p role="alert" className="notice">
                {slotError}
            </p>}{msg && <p role="status" className="notice">
                {msg}
            </p>}{page === 'Home' ? <div className="stats">
                {/* 12 — หน้าหลัก Dashboard */}
                {Object.entries(configs).map(([k, v]) => <button key={k} onClick={() => go(k)}>
                    {v[0]}
                    <strong>
                        {data[k]?.length ?? 0}
                    </strong>
                </button>)}
                <button onClick={() => go('Queue')}>สรุปคิวแพทย์<strong>
                    {(data.Appointments || []).filter(x => x.AppointmentDate === today()).length}
                </strong>
                    <small>คิววันนี้</small>
                </button>
            </div> : page === 'Queue' ? <section>
                {/* 13 — สรุปคิวแพทย์ */}
                <label>แพทย์<select value={queueDoctor} onChange={e => setQueueDoctor(e.target.value)}>
                    <option value="">เลือกแพทย์</option>
                    {data.Doctors?.map(x => <option key={x.DoctorID} value={x.DoctorID}>
                        {x.DoctorName}
                    </option>)}
                </select>
                </label>
                <label>วันที่<input type="date" value={date} onChange={e => setQueueDate(e.target.value)} />
                </label>
                <p>จำนวนคิว: {(data.Appointments || []).filter(x => x.DoctorID === queueDoctor && x.AppointmentDate === date).length}
                </p>
                <table>
                    <thead>
                        <tr>
                            <th>เวลา</th>
                            <th>ผู้ป่วย</th>
                            <th>สถานะ</th>
                        </tr>
                    </thead>
                    <tbody>
                        {queueDoctor && slots.map(s => {
                            const a = data.Appointments?.find(x => x.DoctorID === queueDoctor && x.AppointmentDate === date && (x.AppointmentTime || '').slice(0, 5) === s);
                            return <tr key={s}>
                                <td>
                                    {s}
                                </td>
                                <td>
                                    {a ? patient(a.PatientID) : 'ว่าง'}
                                </td>
                                <td>
                                    {a?.AttendanceStatus || '–'}
                                </td>
                            </tr>;
                        })}
                    </tbody>
                </table>
            </section> : c && <div className="split">
                <section>
                    <h2>
                        {selected === null ? 'เพิ่มข้อมูล' : `แก้ไข ${selected}`}
                    </h2>
                    <form onSubmit={save}>
                        {/* 14 — ฟอร์มกรอกข้อมูล */}
                        <label>รหัส<input readOnly value={selected ?? 'สร้างอัตโนมัติเมื่อบันทึก'} />
                        </label>
                        {c[2].map(([k, label, type, required]) => {
                            const change = v => setForm(old => ({ ...old, [k]: v, ...(['DoctorID', 'AppointmentDate'].includes(k) && page === 'Appointments' ? { AppointmentTime: '' } : {}) }));
                            let options = Array.isArray(type) ? type.map(v => [v, v]) : type === 'patient' ? (data.Patients || []).map(x => [x.PatientID, patient(x.PatientID)]) : type === 'appointment' ? (data.Appointments || []).map(x => [x.AppointmentID, `${x.AppointmentID} ${patient(x.PatientID)}`]) : type === 'doctor' ? (data.Doctors || []).map(x => [x.DoctorID, x.DoctorName]) : type === 'slot' ? available.map(s => [s, s]) : null;
                            return <label key={k}>
                                {label}{required ? ' *' : ''}{options ? <select disabled={type === 'slot' && (!form.DoctorID || !form.AppointmentDate || slotLoading || !!slotError)} required={!!required} value={type === 'slot' ? (form[k] || '').slice(0, 5) : form[k] ?? ''} onChange={e => change(e.target.value)}>
                                    <option value="">
                                        {type === 'slot' ? (slotError ? 'โหลดคิวไม่สำเร็จ' : slotLoading ? 'กำลังตรวจสอบคิว...' : !form.DoctorID || !form.AppointmentDate ? 'เลือกแพทย์และวันที่ก่อน' : available.length ? 'เลือกเวลาว่าง' : 'ไม่มีคิวว่าง') : 'เลือก'}
                                    </option>
                                    {options.map(([v, l]) => <option key={v} value={v}>
                                        {l}
                                    </option>)}
                                </select> : type === 'checkbox' ? <input type="checkbox" checked={!!form[k]} onChange={e => change(e.target.checked)} /> : <input required={!!required} type={type || 'text'} value={type === 'datetime-local' && form[k] ? new Date(new Date(form[k]).getTime() - new Date(form[k]).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : form[k] ?? ''} onChange={e => change(e.target.value)} />}
                            </label>;
                        })}
                        <div className="actions">
                            <button disabled={busy}>บันทึก</button>
                            <button type="button" onClick={clear}>เพิ่ม / ล้างข้อมูล</button>
                            <button type="button" disabled={selected === null || busy} onClick={remove}>ลบ</button>
                        </div>
                    </form>
                </section>
                <section>
                    {/* 15 — ตารางรายการข้อมูล */}
                    <h2>รายการข้อมูล</h2>
                    <input placeholder="ค้นหา..." value={search} onChange={e => setSearch(e.target.value)} />
                    <div className="scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>รหัส</th>
                                    <th>รายละเอียด</th>
                                    <th>
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {(data[page] || []).filter(x => JSON.stringify(x).toLowerCase().includes(search.toLowerCase())).map(x => <tr key={x[c[1]]}>
                                    <td>
                                        {x[c[1]]}
                                    </td>
                                    <td>
                                        {page === 'Patients' ? `${x.FirstName} ${x.LastName}` : page === 'Doctors' ? x.DoctorName : `${patient(x.PatientID)} ${x.AppointmentDate || x.VisitDate || ''} ${x.AppointmentTime || ''}`}
                                    </td>
                                    <td>
                                        <button onClick={() => { setSelected(x[c[1]]); setForm({ ...x }); }}>เลือก</button>
                                    </td>
                                </tr>)}
                            </tbody>
                        </table>
                    </div>
                </section>
            </div>}
        </main>
    </div>;
}
// 16 — เริ่มแสดงผล React
createRoot(document.getElementById('root')).render(<App />);
