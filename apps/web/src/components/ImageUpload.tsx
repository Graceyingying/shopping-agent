import React, { useState } from 'react';

interface ImageUploadProps {
  onUploadSuccess: (urls: string[]) => void;
  initialImages?: string[];
}

export const ImageUpload: React.FC<ImageUploadProps> = ({ onUploadSuccess, initialImages = [] }) => {
  const [uploading, setUploading] = useState(false);
  const [images, setImages] = useState<string[]>(initialImages);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setUploading(true);
    
    const newImages: string[] = [];
    
    // 模擬多圖上傳
    for (const file of files) {
      const reader = new FileReader();
      const promise = new Promise<string>((resolve) => {
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });
      const base64 = await promise;
      newImages.push(base64);
    }

    const updatedImages = [...images, ...newImages];
    setImages(updatedImages);
    onUploadSuccess(updatedImages);
    setUploading(false);
  };

  const removeImage = (index: number) => {
    const updated = images.filter((_, i) => i !== index);
    setImages(updated);
    onUploadSuccess(updated);
  };

  return (
    <div style={{ marginBottom: '30px' }}>
      <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, marginBottom: '12px' }}>
        PRODUCT IMAGES / 商品圖片 (可上傳多張)
      </label>
      
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', marginBottom: '15px' }}>
        {images.map((img, idx) => (
          <div key={idx} style={{ position: 'relative', width: '100%', aspectRatio: '1', border: '1px solid #eee' }}>
            <img src={img} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="" />
            <button 
              onClick={() => removeImage(idx)}
              style={{
                position: 'absolute', top: '-5px', right: '-5px', background: 'red', color: 'white',
                border: 'none', borderRadius: '50%', width: '20px', height: '20px', cursor: 'pointer',
                fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center'
              }}
            >
              ✕
            </button>
          </div>
        ))}
        
        <div style={{ 
          width: '100%', aspectRatio: '1', border: '2px dashed #ddd', 
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: '#fcfcfc', position: 'relative', cursor: 'pointer'
        }}>
          <span style={{ fontSize: '1.5rem', color: '#999' }}>+</span>
          <input 
            type="file" 
            accept="image/*"
            multiple
            onChange={handleFileChange}
            disabled={uploading}
            style={{ 
              position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', 
              opacity: 0, cursor: 'pointer' 
            }} 
          />
        </div>
      </div>
      {uploading && <p style={{ fontSize: '0.7rem', color: '#666' }}>圖片上傳中...</p>}
    </div>
  );
};
