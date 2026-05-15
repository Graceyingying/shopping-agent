import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

const authSchema = z.object({
  email: z.string().email('請輸入正確的電子信箱'),
  password: z.string()
    .min(11, '密碼至少需 11 個字元')
    .regex(/[A-Z]/, '需包含大寫字母')
    .regex(/[a-z]/, '需包含小寫字母')
    .regex(/[0-9]/, '需包含數字')
    .regex(/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/, '需包含特殊字元'),
  name: z.string().optional(),
});

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (token: string, user: any) => void;
}

export const AuthModal = ({ isOpen, onClose, onSuccess }: AuthModalProps) => {
  const [isLogin, setIsLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  
  const { register, handleSubmit, formState: { errors }, reset } = useForm({
    resolver: zodResolver(authSchema)
  });

  const toggleMode = () => {
    setIsLogin(!isLogin);
    reset();
  };

  if (!isOpen) return null;

  const onSubmit = async (data: any) => {
    try {
      const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register';
      const body = isLogin ? data : { ...data, role: 'buyer' }; // 預設角色為買家
      
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || errorData.error?.message || (isLogin ? '登入失敗' : '註冊失敗'));
      }

      const result = await response.json();
      
      if (isLogin) {
        const { accessToken, user } = result;
        onSuccess(accessToken, user);
        onClose();
      } else {
        alert('註冊成功！請查看信箱驗證帳號後再登入。');
        setIsLogin(true);
        reset();
      }
    } catch (err: any) {
      console.error(isLogin ? '登入錯誤:' : '註冊錯誤:', err);
      alert(err.message || (isLogin ? '登入失敗，請檢查帳號密碼' : '註冊失敗，請稍後再試'));
    }
  };

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 2000, backdropFilter: 'blur(4px)'
    }}>
      <div className="glass" style={{
        background: 'white', width: '100%', maxWidth: '450px', padding: '40px',
        borderRadius: '0', position: 'relative'
      }}>
        <button onClick={onClose} style={{
          position: 'absolute', top: '20px', right: '20px', background: 'none', border: 'none',
          fontSize: '24px', cursor: 'pointer'
        }}>✕</button>
        
        <h2 style={{
          textAlign: 'center', textTransform: 'uppercase', letterSpacing: '0.2em',
          fontSize: '1.5rem', marginBottom: '30px'
        }}>
          {isLogin ? 'Login 登入' : 'Register 註冊'}
        </h2>

        <form onSubmit={handleSubmit(onSubmit)}>
          {!isLogin && (
            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, marginBottom: '8px' }}>NICKNAME / 會員暱稱</label>
              <input 
                {...register('name', { required: !isLogin })}
                placeholder="請輸入您的會員暱稱"
                style={{
                  width: '100%', padding: '12px', border: '1px solid #ddd', borderRadius: '0',
                  outline: 'none', fontSize: '0.9rem'
                }} 
              />
              {errors.name && <p style={{ color: 'red', fontSize: '0.7rem', marginTop: '4px' }}>請輸入姓名</p>}
            </div>
          )}

          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, marginBottom: '8px' }}>EMAIL / 電子信箱</label>
            <input 
              {...register('email')}
              style={{
                width: '100%', padding: '12px', border: '1px solid #ddd', borderRadius: '0',
                outline: 'none', fontSize: '0.9rem'
              }} 
            />
            {errors.email && <p style={{ color: 'red', fontSize: '0.7rem', marginTop: '4px' }}>{String(errors.email.message)}</p>}
          </div>

          <div style={{ marginBottom: '30px' }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, marginBottom: '8px' }}>PASSWORD / 密碼</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input 
                type={showPassword ? 'text' : 'password'}
                {...register('password')}
                style={{
                  width: '100%', padding: '12px', border: '1px solid #ddd', borderRadius: '0',
                  outline: 'none', fontSize: '0.9rem', paddingRight: '45px'
                }} 
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer', display: 'flex',
                  alignItems: 'center', justifyContent: 'center', color: '#666',
                  padding: '4px', zIndex: 10, outline: 'none'
                }}
              >
                {showPassword ? (
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                )}
              </button>
            </div>
            {errors.password && <p style={{ color: 'red', fontSize: '0.7rem', marginTop: '4px' }}>{String(errors.password.message)}</p>}
            {!isLogin && (
              <p style={{ fontSize: '0.65rem', color: '#888', marginTop: '8px', lineHeight: '1.4' }}>
                * 密碼需至少 11 個字元，並包含大寫字母、小寫字母、數字及特殊符號
              </p>
            )}
          </div>

          <button type="submit" className="btn-primary" style={{
            width: '100%', borderRadius: '0', padding: '16px', letterSpacing: '0.2em',
            fontSize: '0.9rem'
          }}>
            {isLogin ? 'SIGN IN 登入' : 'CREATE ACCOUNT 註冊'}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: '20px', fontSize: '0.8rem', color: '#666' }}>
          {isLogin ? '尚未擁有帳號？' : '已經有帳號了？'}
          <span 
            onClick={toggleMode}
            style={{ color: 'black', fontWeight: 700, cursor: 'pointer', marginLeft: '8px', textDecoration: 'underline' }}
          >
            {isLogin ? '立即註冊' : '登入帳號'}
          </span>
        </p>
      </div>
    </div>
  );
};
