import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { BeakerIcon } from 'lucide-react';
import toast from 'react-hot-toast';
import axios from 'axios';

export default function Login() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [studentId, setStudentId] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAppContext();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      if (isSignUp) {
        const res = await axios.post(`/auth/signup`, { 
          name, 
          email, 
          password, 
          studentId 
        });
        login(res.data);
        toast.success(`Successfully registered! Welcome, ${res.data.user.name}!`);
        navigate('/');
      } else {
        const res = await axios.post(`/auth/login`, { email, password });
        login(res.data);
        toast.success(`Welcome back, ${res.data.user.name}!`);
        
        if (res.data.user.role === 'admin') {
          navigate('/admin');
        } else {
          navigate('/');
        }
      }
    } catch (error) {
      toast.error(error.response?.data?.error || 'Authentication failed. Please check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center bg-transparent p-4">
      <Card className="w-full max-w-md bg-white/80 dark:bg-zinc-950/85 backdrop-blur-xl border border-slate-200/80 dark:border-zinc-800/90 shadow-2xl dark:shadow-[0_24px_70px_rgba(0,0,0,0.85)]">
        <CardHeader className="text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 dark:from-sky-500 dark:to-indigo-500 text-white shadow-lg dark:shadow-[0_0_24px_rgba(56,189,248,0.3)]">
            <BeakerIcon size={32} />
          </div>
          <div className="flex flex-col items-center gap-1">
            <span className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-slate-900 to-slate-600 dark:from-white dark:to-sky-300">
              KalaM
            </span>
            <span className="text-[10px] font-bold text-slate-600 dark:text-zinc-400 uppercase tracking-widest">
              Kadapalla Lab Management System
            </span>
          </div>
          <div>
            <CardTitle className="text-2xl font-bold text-slate-900 dark:text-white">
              {isSignUp ? 'Create an Account' : 'Welcome Back'}
            </CardTitle>
            <CardDescription className="text-slate-600 dark:text-zinc-400 mt-1">
              {isSignUp ? 'Enter your details to register as a student' : 'Enter your credentials to access the lab'}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSubmit} className="space-y-4">
            {isSignUp && (
              <>
                <div className="space-y-2">
                  <label className="text-sm font-medium leading-none text-slate-800 dark:text-zinc-200">Full Name</label>
                  <input 
                    type="text" 
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-slate-300 dark:border-zinc-700 bg-white/90 dark:bg-zinc-900/95 px-3 py-2 text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:focus-visible:ring-sky-400"
                    placeholder="John Doe"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium leading-none text-slate-800 dark:text-zinc-200">Student ID</label>
                  <input 
                    type="text" 
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-slate-300 dark:border-zinc-700 bg-white/90 dark:bg-zinc-900/95 px-3 py-2 text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:focus-visible:ring-sky-400"
                    placeholder="STU12345"
                  />
                </div>
              </>
            )}
            <div className="space-y-2">
              <label className="text-sm font-medium leading-none text-slate-800 dark:text-zinc-200">Email</label>
              <input 
                type="email" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="flex h-10 w-full rounded-md border border-slate-300 dark:border-zinc-700 bg-white/90 dark:bg-zinc-900/95 px-3 py-2 text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:focus-visible:ring-sky-400"
                placeholder="Enter your email"
                required
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium leading-none text-slate-800 dark:text-zinc-200">Password</label>
              <input 
                type="password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="flex h-10 w-full rounded-md border border-slate-300 dark:border-zinc-700 bg-white/90 dark:bg-zinc-900/95 px-3 py-2 text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:focus-visible:ring-sky-400"
                placeholder="••••••••"
                required
              />
            </div>
            <Button type="submit" className="w-full shadow-md" disabled={isLoading}>
              {isLoading ? (isSignUp ? 'Creating account...' : 'Signing in...') : (isSignUp ? 'Sign Up' : 'Sign In')}
            </Button>
          </form>
          
          <div className="text-center pt-2">
            <button 
              type="button"
              onClick={() => {
                setIsSignUp(!isSignUp);
                setName('');
                setStudentId('');
              }}
              className="text-sm text-indigo-600 dark:text-sky-400 hover:text-indigo-500 dark:hover:text-sky-300 hover:underline font-medium transition-colors"
            >
              {isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
