// Gemini Vision API — extract transactions from bank statement images

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

const EXTRACTION_PROMPT = `你是財務帳單辨識助手。請從這張帳單截圖中提取所有交易記錄。

請以 JSON 陣列格式返回，不要任何說明文字，只有 JSON：
[
  {
    "date": "YYYY/MM/DD",
    "description": "交易說明",
    "amount": 金額（正數為收入/存入，負數為支出/扣款）,
    "category": "分類（餐飲/交通/居住/娛樂/購物/薪資/投資/醫療/其他）"
  }
]

注意：
- 日期格式必須是 YYYY/MM/DD
- 金額為數字，不含貨幣符號
- 若無法辨識某欄位，用空字串或 0`;

/**
 * Extract transactions from an image file using Gemini Vision API.
 * @param {File} imageFile
 * @param {string} apiKey - Gemini API key
 * @param {string} [accountName] - account to tag on all extracted entries
 * @returns {Promise<Array>} parsed transaction entries
 */
export async function extractTransactionsFromImage(imageFile, apiKey, accountName = '') {
  const base64 = await _fileToBase64(imageFile);
  const mimeType = imageFile.type || 'image/jpeg';

  const body = {
    contents: [{
      parts: [
        { text: EXTRACTION_PROMPT },
        {
          inline_data: {
            mime_type: mimeType,
            data: base64.split(',')[1],
          },
        },
      ],
    }],
    generationConfig: {
      temperature: 0.1,
    },
  };

  const res = await fetch(`${GEMINI_URL}?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    let msg = `Gemini API 錯誤 (${res.status})`;
    try {
      const err = await res.json();
      msg = err.error?.message || msg;
    } catch {}
    throw new Error(msg);
  }

  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

  const jsonMatch = text.match(/\[[\s\S]*\]/);
  if (!jsonMatch) throw new Error('無法從 Gemini 回應中解析 JSON');

  const parsed = JSON.parse(jsonMatch[0]);

  return parsed
    .filter(e => e.date)
    .map(e => ({
      date: e.date || '',
      account: accountName,
      category: e.category || '其他',
      description: e.description || '',
      amount: typeof e.amount === 'number' ? e.amount : parseFloat(e.amount) || 0,
      type: (parseFloat(e.amount) || 0) >= 0 ? '收入' : '支出',
    }));
}

function _fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = e => resolve(e.target.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
