import React from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';

const loginSchema = z.object({
  email: z.string().email('請輸入正確的電子信箱'),
  password: z.string().min(6, '密碼至少需 6 個字元'),
});

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (token: string, user: any) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [isLogin, setIsLogin] = React.useState(true);
  
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(loginSchema)
  });

  if (!isOpen) return null;

  const onSubmit = async (data: any) => {
    try {
      // 這裡對接 api.auth.login
      console.log('提交登入:', data);
      // 模擬登入成功
      // const res = await api.auth.login(data);
      // onSuccess(res.data.accessToken, res.data.user);
      onClose();
    } catch (err) {
      alert('登入失敗，請檢查帳號密碼');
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
          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, marginBottom: '8px' }}>EMAIL / 電子信箱</label>
            <input 
              {...register('email')}
              style={{
                width: '100%', padding: '12px', border: '1px solid #ddd', borderRadius: '0',
                outline: 'none', fontSize: '0.9rem'
              }} 
            />
            {errors.email && <p style={{ color: 'red', fontSize: '0.7rem', marginTop: '4px' }}>{errors.email.message as string}</p>}
          </div>

          <div style={{ marginBottom: '30px' }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, marginBottom: '8px' }}>PASSWORD / 密碼</label>
            <input 
              type="password"
              {...register('password')}
              style={{
                width: '100%', padding: '12px', border: '1px solid #ddd', borderRadius: '0',
                outline: 'none', fontSize: '0.9rem'
              }} 
            />
            {errors.password && <p style={{ color: 'red', fontSize: '0.7rem', marginTop: '4px' }}>{errors.password.message as string}</p>}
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
            onClick={() => setIsLogin(!isLogin)}
            style={{ color: 'black', fontWeight: 700, cursor: 'pointer', marginLeft: '8px', textDecoration: 'underline' }}
          >
            {isLogin ? '立即註冊' : '登入帳號'}
          </span>
        </p>
      </div>
    </div>
  );
};
