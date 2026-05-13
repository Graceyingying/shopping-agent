import React, { useState } from 'react';
import { api } from '../api/client';
import axios from 'axios';

interface ImageUploadProps {
  onUploadSuccess: (url: string) => void;
}

export const ImageUpload: React.FC<ImageUploadProps> = ({ onUploadSuccess }) => {
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 顯示預覽
    const reader = new FileReader();
    reader.onloadend = () => setPreview(reader.result as string);
    reader.readAsDataURL(file);

    try {
      setUploading(true);
      
      // 1. 向 Product Service 獲取預簽章 URL
      const fileName = `${Date.now()}-${file.name}`;
      const res = await axios.get('http://43.167.212.74:3002/api/products/upload-url', {
        params: { fileName },
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });

      const { uploadUrl, publicUrl } = res.data.data;

      // 2. 直接上傳到 MinIO
      await axios.put(uploadUrl, file, {
        headers: { 'Content-Type': file.type }
      });

      // 3. 回傳最終可訪問的 URL
      onUploadSuccess(publicUrl);
      alert('圖片上傳成功！');
    } catch (err) {
      console.error('上傳失敗:', err);
      alert('圖片上傳失敗，請稍後再試');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div style={{ marginBottom: '20px' }}>
      <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, marginBottom: '8px' }}>
        PRODUCT IMAGE / 商品圖片
      </label>
      
      <div style={{ 
        width: '100%', height: '200px', border: '1px dashed #ddd', 
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: '#fcfcfc', position: 'relative', cursor: 'pointer'
      }}>
        {preview ? (
          <img src={preview} style={{ width: '100%', height: '100%', objectFit: 'contain' }} alt="Preview" />
        ) : (
          <span style={{ fontSize: '0.8rem', color: '#999' }}>
            {uploading ? '上傳中...' : '點擊或拖曳圖片至此處'}
          </span>
        )}
        <input 
          type="file" 
          accept="image/*"
          onChange={handleFileChange}
          disabled={uploading}
          style={{ 
            position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', 
            opacity: 0, cursor: 'pointer' 
          }} 
        />
      </div>
      {uploading && <div style={{ height: '2px', background: '#000', width: '50%', marginTop: '10px', transition: '0.3s' }}></div>}
    </div>
  );
};
