import { useEffect, useState } from 'react';

type ToastType = 'success' | 'error' | 'info';

interface ToastDetail {
  message: string;
  type?: ToastType;
}

const Toast = () => {
  const [message, setMessage] = useState('');
  const [type, setType] = useState<ToastType>('info');
  const [visible, setVisible] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const handleToast = (event: Event) => {
      const customEvent = event as CustomEvent<ToastDetail>;
      setMessage(customEvent.detail?.message || '');
      setType(customEvent.detail?.type || 'info');
      setVisible(true);
    };

    window.addEventListener('app:toast', handleToast as EventListener);
    return () => window.removeEventListener('app:toast', handleToast as EventListener);
  }, []);

  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(() => setVisible(false), 2600);
    return () => window.clearTimeout(timer);
  }, [visible]);

  if (!mounted || !visible || !message) return null;

  return <div className={`app-toast app-toast-${type}`}>{message}</div>;
};

export default Toast;
