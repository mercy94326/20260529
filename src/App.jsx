import { useState, useEffect } from 'react'

// 你提供的 Google Apps Script 部署網址（作為系統預設值）
const DEFAULT_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycby0xnBbA8GrGmUgbEKTqrj4c6JmJe2p1TZ2Y5ECbLZTic5xbgZMBR1l8vuts_6wdUxXsA/exec';

function App() {
  // 事項清單狀態 (從 localStorage 讀取，若無則為空陣列)
  const [events, setEvents] = useState(() => {
    const savedEvents = localStorage.getItem('calendar_events');
    return savedEvents ? JSON.parse(savedEvents) : [];
  });
  const [form, setForm] = useState({ title: '', start: '', end: '', category: '工作' });
  const [status, setStatus] = useState('');
  
  // API 網址狀態 (初始化時優先讀取 localStorage，若無則使用 DEFAULT_SCRIPT_URL)
  const [scriptUrl, setScriptUrl] = useState(() => {
    const savedUrl = localStorage.getItem('calendar_api_url');
    return (savedUrl && savedUrl.trim() !== '') ? savedUrl : DEFAULT_SCRIPT_URL;
  });

  // 當 scriptUrl 或 events 改變時，存入 localStorage
  useEffect(() => {
    localStorage.setItem('calendar_api_url', scriptUrl);
    localStorage.setItem('calendar_events', JSON.stringify(events));
  }, [scriptUrl, events]);

  // 月曆切換狀態
  const [currentDate, setCurrentDate] = useState(new Date());

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const prevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  // 格式化日期為 ICS 所需的 T000000Z 格式
  const formatToICSDate = (dateStr) => {
    if (!dateStr) return '';
    return new Date(dateStr).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  };

  // 匯出 ICS 檔案
  const handleExportICS = () => {
    let icsContent = "BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//Calendar App//CN\n";
    
    events.forEach(event => {
      icsContent += "BEGIN:VEVENT\n";
      icsContent += `SUMMARY:${event.title}\n`;
      icsContent += `DTSTART:${formatToICSDate(event.start)}\n`;
      icsContent += `DTEND:${formatToICSDate(event.end)}\n`;
      icsContent += `CATEGORIES:${event.category}\n`;
      icsContent += "END:VEVENT\n";
    });

    icsContent += "END:VCALENDAR";

    const blob = new Blob([icsContent], { type: 'text/calendar' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `calendar-events-${new Date().toISOString().split('T')[0]}.ics`;
    link.click();
  };

  // 匯入 ICS 檔案
  const handleImportICS = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target.result;
      const eventBlocks = content.split('BEGIN:VEVENT').slice(1);
      
      const importedEvents = eventBlocks.map(block => {
        const title = block.match(/SUMMARY:(.*)/)?.[1] || '無標題';
        const startRaw = block.match(/DTSTART:(.*)/)?.[1] || '';
        const endRaw = block.match(/DTEND:(.*)/)?.[1] || '';
        const category = block.match(/CATEGORIES:(.*)/)?.[1] || '未分類';

        // 簡易日期轉換 (處理 YYYYMMDDTHHMMSSZ)
        const parseICSDate = (str) => {
          if (str.length < 8) return '';
          const y = str.substring(0, 4), m = str.substring(4, 6), d = str.substring(6, 8);
          const h = str.substring(9, 11) || '00', min = str.substring(11, 13) || '00';
          return `${y}-${m}-${d}T${h}:${min}`;
        };

        return { title, start: parseICSDate(startRaw), end: parseICSDate(endRaw), category };
      });

      setEvents([...events, ...importedEvents]);
      setStatus('📥 成功匯入行事曆數據！');
      setTimeout(() => setStatus(''), 3000);
    };
    reader.readAsText(file);
  };

  // 新增事項
  const handleAddEvent = (e) => {
    e.preventDefault();
    if (!form.title || !form.start) return;
    setEvents([...events, form]);
    setForm({ title: '', start: '', end: '', category: '工作' });
    setStatus('✅ 成功新增一筆事項');
    setTimeout(() => setStatus(''), 2000);
  };

  // 刪除事項
  const handleDelete = (index) => {
    const updatedEvents = events.filter((_, i) => i !== index);
    setEvents(updatedEvents);
    setStatus('🗑️ 已移除該行程');
    setTimeout(() => setStatus(''), 2000);
  };

  // 儲存至 Google Sheets
  const syncToSheets = async () => {
    if (!scriptUrl || scriptUrl.trim() === '' || scriptUrl.includes('YOUR_GOOGLE_APPS_SCRIPT_URL')) {
      alert('💡 請先設定有效的 Google Apps Script URL 以啟用同步功能');
      return;
    }
    
    setStatus('⏳ 正在同步至雲端母體...');
    try {
      await fetch(scriptUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(events)
      });
      setStatus('⚡ 數據已完美同步至 Google Sheets！');
      setTimeout(() => setStatus(''), 4000);
    } catch (error) {
      setStatus('❌ 同步失敗：' + error.message);
    }
  };

  // 彈出行程詳細資訊
  const showEventDetail = (ev) => {
    alert(`📅 行程詳情：\n\n📌 名稱：${ev.title}\n🏷️ 分類：${ev.category}\n🛫 開始：${ev.start.replace('T', ' ')}\n🛬 結束：${ev.end ? ev.end.replace('T', ' ') : '無設定'}`);
  };

  // 生成月曆格子
  const renderCalendar = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const days = [];

    // 取得今天的年、月、日
    const today = new Date();
    const todayYear = today.getFullYear();
    const todayMonth = today.getMonth();
    const todayDate = today.getDate();

    // 填充空白
    for (let i = 0; i < firstDay; i++) {
      days.push(<div key={`empty-${i}`} className="calendar-day empty"></div>);
    }

    // 填充日期
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayEvents = events.filter(ev => ev.start.startsWith(dateStr));
      
      // 判斷這一格是不是今天
      const isToday = year === todayYear && month === todayMonth && d === todayDate;
      
      days.push(
        <div key={d} className={`calendar-day ${isToday ? 'today-highlight' : ''}`}>
          <div className="day-header-row">
            <span className="day-number">{d}</span>
            {isToday && <span className="today-badge">TODAY</span>}
          </div>
          
          <div className="day-events-container">
            {dayEvents.map((ev, i) => (
              <div 
                key={i} 
                className={`calendar-event-bar ${ev.category}`} 
                onClick={(e) => {
                  e.stopPropagation();
                  showEventDetail(ev);
                }}
                title="點擊查看詳情"
              >
                {ev.title}
              </div>
            ))}
          </div>
        </div>
      );
    }
    return days;
  };

  return (
    <div className="app-container">
      {/* 升級版行事曆 CSS（含今日亮棟特效） */}
      <style>{`
        body {
          background-color: #0b0f19;
          background-image: 
            radial-gradient(at 0% 0%, rgba(31, 41, 234, 0.08) 0, transparent 50%),
            radial-gradient(at 100% 100%, rgba(139, 92, 246, 0.05) 0, transparent 50%);
          color: #f1f5f9;
          font-family: 'PingFang TC', -apple-system, BlinkMacSystemFont, sans-serif;
        }

        .app-container {
          max-width: 1150px;
          margin: 40px auto;
          padding: 0 24px;
        }

        header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 32px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.05);
          padding-bottom: 16px;
        }

        header h1 {
          font-size: 1.8rem;
          font-weight: 800;
          letter-spacing: 1px;
          background: linear-gradient(135deg, #6366f1, #a855f7);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          display: flex;
          align-items: center;
          gap: 10px;
        }

        header h1::before {
          content: '📅';
          -webkit-text-fill-color: initial;
        }

        .status-bar {
          background: rgba(99, 102, 241, 0.15);
          border: 1px solid rgba(99, 102, 241, 0.3);
          color: #c7d2fe;
          padding: 8px 18px;
          border-radius: 30px;
          font-size: 0.85rem;
          font-weight: 500;
          box-shadow: 0 0 15px rgba(99, 102, 241, 0.1);
        }

        .control-panel {
          display: grid;
          grid-template-columns: 1.8fr 1.2fr;
          gap: 24px;
          margin-bottom: 24px;
        }

        @media (max-width: 768px) {
          .control-panel { grid-template-columns: 1fr; }
        }

        .card {
          background: rgba(22, 28, 45, 0.6);
          backdrop-filter: blur(12px);
          border-radius: 16px;
          padding: 24px;
          border: 1px solid rgba(255, 255, 255, 0.06);
          box-shadow: 0 10px 30px -10px rgba(0,0,0,0.5);
        }

        .card h2, .event-list h2 {
          font-size: 1.15rem;
          color: #94a3b8;
          margin-bottom: 18px;
          font-weight: 600;
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .card:nth-child(1) h2::before { content: '✨'; }
        .card:nth-child(2) h2::before { content: '⚙️'; }
        .calendar-section h2::before { content: '🗓️'; }
        .event-list h2::before { content: '📋'; }

        form {
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        input[type="text"], input[type="datetime-local"], select {
          background: rgba(15, 23, 42, 0.6);
          border: 1px solid rgba(255, 255, 255, 0.1);
          padding: 12px;
          border-radius: 10px;
          font-size: 0.9rem;
          color: #f8fafc;
          outline: none;
          transition: all 0.3s;
        }

        input:focus, select:focus {
          border-color: #6366f1;
          box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.25);
          background: rgba(15, 23, 42, 0.9);
        }

        .time-inputs {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
        }

        button, .file-input-label {
          padding: 12px;
          border-radius: 10px;
          font-size: 0.9rem;
          font-weight: 600;
          cursor: pointer;
          border: none;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          transition: all 0.2s ease;
        }

        .primary-btn {
          background: linear-gradient(135deg, #4f46e5, #6366f1);
          color: white;
          box-shadow: 0 4px 12px rgba(79, 70, 229, 0.3);
        }
        .primary-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 18px rgba(79, 70, 229, 0.4);
        }

        .button-group {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .secondary-btn, .file-input-label {
          background: rgba(255, 255, 255, 0.05);
          color: #cbd5e1;
          border: 1px solid rgba(255, 255, 255, 0.08);
        }
        .secondary-btn:hover, .file-input-label:hover {
          background: rgba(255, 255, 255, 0.12);
          color: #fff;
        }

        .sync-btn {
          background: linear-gradient(135deg, #059669, #10b981);
          color: white;
          box-shadow: 0 4px 12px rgba(16, 185, 129, 0.2);
        }
        .sync-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 18px rgba(16, 185, 129, 0.3);
        }

        /* 月曆大區塊 */
        .calendar-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 20px;
          background: rgba(255,255,255,0.02);
          padding: 8px 16px;
          border-radius: 12px;
        }

        .calendar-header h2 {
          margin-bottom: 0;
          font-size: 1.3rem;
          font-weight: 700;
          color: #fff;
        }

        .nav-btn {
          background: transparent;
          color: #94a3b8;
          font-size: 1.1rem;
        }
        .nav-btn:hover {
          color: #6366f1;
          transform: scale(1.2);
        }

        .calendar-grid {
          display: grid;
          grid-template-columns: repeat(7, 1fr);
          gap: 8px;
        }

        .weekday {
          text-align: center;
          font-weight: 700;
          color: #64748b;
          font-size: 0.85rem;
          padding: 6px 0;
        }

        /* 基本日曆格子樣式 */
        .calendar-day {
          background: rgba(15, 23, 42, 0.4);
          border: 1px solid rgba(255, 255, 255, 0.05);
          border-radius: 10px;
          min-height: 100px;
          padding: 8px;
          display: flex;
          flex-direction: column;
          gap: 6px;
          transition: all 0.2s ease;
        }
        .calendar-day:hover:not(.empty) {
          border-color: rgba(99, 102, 241, 0.3);
          background: rgba(15, 23, 42, 0.7);
        }

        .calendar-day.empty { background: transparent; border: none; }
        
        .day-header-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          width: 100%;
        }

        .day-number { 
          font-size: 0.85rem; 
          font-weight: 700; 
          color: #64748b;
        }

        /* 🌟 重點：今天日期的科技發光外圈樣式 */
        .calendar-day.today-highlight {
          border: 2px solid #6366f1;
          background: rgba(99, 102, 241, 0.1);
          box-shadow: 0 0 15px rgba(99, 102, 241, 0.25);
        }
        .calendar-day.today-highlight .day-number {
          color: #fff;
          font-weight: 800;
        }

        /* 今天日期的精緻小標籤 */
        .today-badge {
          background: linear-gradient(135deg, #4f46e5, #a855f7);
          color: white;
          font-size: 0.65rem;
          font-weight: 800;
          padding: 1px 5px;
          border-radius: 4px;
          letter-spacing: 0.5px;
        }

        /* 行程條容器 */
        .day-events-container {
          display: flex;
          flex-direction: column;
          gap: 4px;
          overflow-y: auto;
          max-height: 70px;
        }

        /* 文字行程條條狀樣式 */
        .calendar-event-bar {
          font-size: 0.75rem;
          padding: 3px 6px;
          border-radius: 4px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          font-weight: 600;
          cursor: pointer;
          transition: transform 0.1s, filter 0.2s;
          border-left: 3px solid currentColor;
        }
        .calendar-event-bar:hover {
          transform: scale(1.03);
          filter: brightness(1.2);
        }

        /* 下方的詳細事項清單表格 */
        .event-list {
          margin-top: 24px;
          overflow-x: auto;
        }

        table { width: 100%; border-collapse: collapse; text-align: left; font-size: 0.9rem; }
        th { 
          background: rgba(15, 23, 42, 0.5); 
          color: #94a3b8; 
          padding: 14px; 
          border-bottom: 2px solid rgba(255,255,255,0.08);
          font-weight: 600;
        }
        td { padding: 14px; border-bottom: 1px solid rgba(255, 255, 255, 0.04); color: #cbd5e1; }
        tr:hover td { background: rgba(255, 255, 255, 0.02); }

        /* 分類色彩定義 */
        .tag {
          display: inline-flex;
          padding: 4px 12px;
          border-radius: 20px;
          font-size: 0.75rem;
          font-weight: 600;
          border: 1px solid rgba(255,255,255,0.1);
        }

        .工作 { background: rgba(59, 130, 246, 0.2); color: #60a5fa; }
        .個人 { background: rgba(16, 185, 129, 0.2); color: #34d399; }
        .重要 { background: rgba(239, 68, 68, 0.2); color: #f87171; }
        .其他 { background: rgba(139, 92, 246, 0.2); color: #a78bfa; }

        .delete-btn {
          background: rgba(239, 68, 68, 0.1) !important;
          color: #f87171 !important;
          border: 1px solid rgba(239, 68, 68, 0.2) !important;
          padding: 6px 14px !important;
          border-radius: 8px !important;
        }
        .delete-btn:hover {
          background: #ef4444 !important;
          color: white !important;
        }
      `}</style>

      <header>
        <h1>行事曆管理系統</h1>
        {status && <p className="status-bar">{status}</p>}
      </header>

      <section className="control-panel">
        <div className="card">
          <h2>新增事項</h2>
          <form onSubmit={handleAddEvent}>
            <input 
              type="text" placeholder="💡 寫下要做的事情..." value={form.title}
              onChange={e => setForm({...form, title: e.target.value})}
            />
            <div className="time-inputs">
              <input 
                type="datetime-local" value={form.start}
                onChange={e => setForm({...form, start: e.target.value})}
              />
              <input 
                type="datetime-local" value={form.end}
                onChange={e => setForm({...form, end: e.target.value})}
              />
            </div>
            <select value={form.category} onChange={e => setForm({...form, category: e.target.value})}>
              <option value="工作">💻 工作</option>
              <option value="個人">🧘 個人</option>
              <option value="重要">🚨 重要</option>
              <option value="其他">🎈 其他</option>
            </select>
            <button type="submit" className="primary-btn">➕ 新增至行程清單</button>
          </form>
        </div>

        <div className="card">
          <h2>資料操作</h2>
          <div style={{ marginBottom: '15px' }}>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input 
                type="text" placeholder="🔗 設定 Google API 網址..." value={scriptUrl}
                onChange={e => setScriptUrl(e.target.value)}
                style={{ flex: 1, fontSize: '0.7rem', padding: '8px', opacity: 0.6, height: '36px' }}
              />
              <button 
                onClick={() => { if(confirm('確定要恢復預設 API 網址嗎？')) setScriptUrl(DEFAULT_SCRIPT_URL); }}
                className="secondary-btn"
                style={{ padding: '0 12px', fontSize: '0.7rem', height: '36px', whiteSpace: 'nowrap' }}
              >
                重置
              </button>
            </div>
          </div>
          <div className="button-group">
            <button onClick={handleExportICS} className="secondary-btn">📤 匯出行事曆 (ICS)</button>
            <label className="file-input-label">
              📥 匯入外部 ICS
              <input type="file" accept=".ics" onChange={handleImportICS} hidden />
            </label>
            <button onClick={syncToSheets} className="sync-btn">☁️ 同步至 Google Sheets</button>
          </div>
        </div>
      </section>

      <section className="calendar-section card">
        <div className="calendar-header">
          <button onClick={prevMonth} className="nav-btn">◀</button>
          <h2>{currentDate.getFullYear()}年 {currentDate.getMonth() + 1}月</h2>
          <button onClick={nextMonth} className="nav-btn">▶</button>
        </div>
        <div className="calendar-grid">
          <div className="weekday">日</div>
          <div className="weekday">一</div>
          <div className="weekday">二</div>
          <div className="weekday">三</div>
          <div className="weekday">四</div>
          <div className="weekday">五</div>
          <div className="weekday">六</div>
          {renderCalendar()}
        </div>
      </section>

      <section className="event-list card">
        <h2>事項清單 ({events.length})</h2>
        <table>
          <thead>
            <tr>
              <th>事項名稱</th>
              <th>🛫 開始時間</th>
              <th>🛬 結束時間</th>
              <th>分類狀態</th>
              <th>移除操作</th>
            </tr>
          </thead>
          <tbody>
            {events.map((ev, idx) => (
              <tr key={idx}>
                <td style={{fontWeight: '700', color: '#fff'}}>{ev.title}</td>
                <td>{ev.start.replace('T', ' ')}</td>
                <td>{ev.end.replace('T', ' ')}</td>
                <td><span className={`tag ${ev.category}`}>{ev.category}</span></td>
                <td>
                  <button onClick={() => handleDelete(idx)} className="delete-btn">🗑️ 刪除</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  )
}

export default App