import { getAccessToken, signIn } from './googleAuth';
import { PENDING_FOLDER_ID } from './config';

/**
 * 上傳檔案到指定的 Google Drive 資料夾
 * 使用 2 步驟上傳法：先上傳內容 (media)，再更新 Metadata (檔名與資料夾)
 * @param {File} file 使用者選擇的檔案物件
 * @returns {Promise<Object>} 上傳成功後的 File Resource
 */
export async function uploadFileToDrive(file) {
  let token = getAccessToken();
  
  // 如果沒有 Token，要求登入
  if (!token) {
    signIn();
    throw new Error("請先登入 Google 帳號授權");
  }

  try {
    // 步驟 1：上傳檔案內容 (建立資源)
    const uploadRes = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=media', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': file.type || 'application/octet-stream',
      },
      body: file
    });

    if (!uploadRes.ok) {
      if (uploadRes.status === 401 || uploadRes.status === 403) {
         // Token 可能過期或權限不足，要求重新登入
         throw new Error("RequireAuth");
      }
      const err = await uploadRes.json();
      throw new Error(err.error?.message || '上傳內容失敗');
    }

    const uploadedFile = await uploadRes.json(); 

    // 步驟 2：更新 Metadata (設定正確的檔名並移動到 PENDING_FOLDER_ID 資料夾)
    // 這裡使用 addParents 加入到指定資料夾
    const metaRes = await fetch(`https://www.googleapis.com/drive/v3/files/${uploadedFile.id}?addParents=${PENDING_FOLDER_ID}`, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: file.name
      })
    });

    if (!metaRes.ok) {
      const err = await metaRes.json();
      throw new Error(err.error?.message || '更新檔案屬性失敗');
    }

    return await metaRes.json();

  } catch (error) {
    if (error.message === "RequireAuth") {
      signIn();
      throw new Error("權限憑證無效或已過期，請於授權後重試");
    }
    throw error;
  }
}
