/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { auth, db } from './lib/firebase';
import { onAuthStateChanged, GoogleAuthProvider, signInWithPopup, User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc, setDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { Loader2, Zap, Image as ImageIcon, History, LogOut, Github, Wand2, Download, Share2, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from './lib/utils';
import { GoogleGenAI } from '@google/genai';

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [credits, setCredits] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [history, setHistory] = useState<any[]>([]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user);
      if (user) {
        const userDocRef = doc(db, 'users', user.uid);
        const userDoc = await getDoc(userDocRef);
        
        if (!userDoc.exists()) {
          await setDoc(userDocRef, {
            uid: user.uid,
            email: user.email,
            credits: 5,
            createdAt: serverTimestamp(),
            subscriptionLevel: 'free'
          });
        }

        onSnapshot(userDocRef, (doc) => {
          if (doc.exists()) {
            setCredits(doc.data().credits);
          }
        });

        // Listen for history changes
        const { query, collection, where, orderBy, onSnapshot: onSnap } = await import('firebase/firestore');
        const q = query(
          collection(db, 'generations'),
          where('userId', '==', user.uid),
          orderBy('createdAt', 'desc')
        );
        
        onSnap(q, (snapshot) => {
          const gens = snapshot.docs.map(doc => doc.data());
          setHistory(gens);
        });
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const login = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login failed", error);
    }
  };

  const handleGenerate = async () => {
    if (!user || credits <= 0 || !prompt.trim() || isGenerating) return;
    
    setIsGenerating(true);
    try {
      const userDocRef = doc(db, 'users', user.uid);
      await setDoc(userDocRef, { credits: credits - 1 }, { merge: true });

      const response = await ai.models.generateContent({
        model: 'gemini-2.0-flash', // Use faster model for demo
        contents: {
          parts: [{ text: prompt }]
        }
      });

      const imagePart = response.candidates?.[0]?.content?.parts.find(p => p.inlineData);
      if (imagePart?.inlineData) {
        const url = `data:image/png;base64,${imagePart.inlineData.data}`;
        setGeneratedImage(url);
        
        const genId = crypto.randomUUID();
        await setDoc(doc(db, 'generations', genId), {
          id: genId,
          userId: user.uid,
          prompt,
          imageUrl: url,
          createdAt: serverTimestamp()
        });
      } else {
         // Fallback if model doesn't return image part directly in this version
         throw new Error("No image generated");
      }
    } catch (error) {
      alert("Generation failed. Please try again.");
      console.error(error);
    } finally {
      setIsGenerating(false);
    }
  };

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-brand-bg">
        <motion.div 
          animate={{ scale: [1, 1.1, 1], rotate: [0, 90, 0] }}
          transition={{ duration: 2, repeat: Infinity }}
        >
          <Sparkles className="w-12 h-12 text-brand-accent-light opacity-20" />
        </motion.div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-brand-bg px-6">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center max-w-xl"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-slate-800 bg-brand-surface text-[10px] uppercase tracking-widest font-bold text-brand-accent-light mb-8">
            <Zap className="w-3 h-3" />
            Beta v1.0 • Lumina AI
          </div>
          <h1 className="text-6xl font-display font-bold tracking-tight mb-6 bg-gradient-to-b from-white to-slate-500 bg-clip-text text-transparent">
            LUMINA.AI
          </h1>
          <p className="text-slate-400 text-lg mb-10 font-light leading-relaxed">
            Architect your imagination with precision. 
            High-contrast visual generation powered by Geometric Balance.
          </p>
          <button 
            onClick={login}
            className="group relative flex items-center gap-3 px-8 py-4 bg-brand-accent text-white font-bold rounded-xl shadow-lg shadow-brand-accent/20 transition-all hover:scale-105 active:scale-95"
          >
            <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-20 transition-opacity" />
            <img src="https://www.google.com/favicon.ico" className="w-5 h-5 grayscale brightness-200" alt="" referrerPolicy="no-referrer" />
            Continue with Google
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="h-screen w-full bg-brand-bg text-slate-200 flex flex-col font-sans overflow-hidden">
      {/* Top Navigation Bar */}
      <nav className="h-16 border-b border-brand-border flex items-center justify-between px-6 bg-brand-surface">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-brand-accent rounded-lg flex items-center justify-center">
            <div className="w-4 h-4 bg-white rounded-sm"></div>
          </div>
          <span className="text-xl font-bold tracking-tight text-white uppercase">Lumina</span>
          <span className="ml-2 px-2 py-0.5 bg-slate-900 text-[10px] text-brand-accent-light font-mono rounded border border-indigo-900/50">V2.4</span>
        </div>
        
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-3 bg-slate-900/50 border border-brand-border px-4 py-1.5 rounded-full">
            <span className="text-xs text-slate-500 uppercase tracking-widest font-bold">Credits</span>
            <div className="h-4 w-px bg-slate-700"></div>
            <span className="text-sm font-bold text-white">{credits}</span>
            <button className="text-brand-accent-light hover:text-brand-accent transition-colors">
              <Zap className="w-4 h-4 fill-current" />
            </button>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-medium text-white leading-none">{user.displayName || 'Architect'}</p>
              <p className="text-[10px] text-brand-accent-light uppercase font-bold mt-1">Pro Member</p>
            </div>
            <div className="relative group">
              <img 
                src={user.photoURL || `https://ui-avatars.com/api/?name=${user.email}`} 
                className="w-10 h-10 rounded-full border-2 border-brand-border bg-gradient-to-tr from-indigo-500 to-purple-500 cursor-pointer" 
                alt="Profile"
                referrerPolicy="no-referrer"
              />
              <div className="absolute top-12 right-0 w-48 bg-brand-surface border border-brand-border rounded-xl shadow-2xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 p-2">
                <button 
                  onClick={() => auth.signOut()}
                  className="w-full text-left px-4 py-2 text-sm text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-all flex items-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        </div>
      </nav>

      <div className="flex flex-1 overflow-hidden">
        {/* Settings Sidebar */}
        <aside className="w-[320px] bg-brand-surface border-r border-brand-border p-6 flex flex-col gap-8 hidden lg:flex overflow-y-auto">
          {/* Prompt Input */}
          <section>
            <label className="text-[10px] uppercase tracking-[0.2em] font-bold text-slate-500 mb-3 block text-center sm:text-left">Text Prompt</label>
            <div className="relative">
              <textarea 
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                className="w-full h-40 bg-slate-900/50 border border-slate-700 rounded-xl p-4 text-sm text-slate-200 focus:outline-none focus:border-brand-accent transition-colors resize-none mb-2" 
                placeholder="Describe what you want to see..."
              />
              <div className="flex justify-between items-center px-1">
                <span className="text-[10px] text-slate-600 font-mono">{prompt.length}/1000</span>
                <button 
                  onClick={() => setPrompt('')}
                  className="text-[10px] text-slate-600 hover:text-white uppercase font-bold tracking-tighter"
                >
                  Clear
                </button>
              </div>
            </div>
          </section>

          {/* Model Settings */}
          <section className="space-y-6">
            <div>
              <label className="text-[10px] uppercase tracking-[0.2em] font-bold text-slate-500 mb-3 block">Style Preset</label>
              <div className="grid grid-cols-2 gap-2 text-center">
                {['Cinematic', 'Anime', 'Photoreal', 'Digital Art'].map((style) => (
                  <button 
                    key={style}
                    onClick={() => setPrompt(p => p + (p ? `, ${style}` : style))}
                    className="bg-slate-800/40 border border-slate-700 text-slate-400 text-xs py-2 rounded-lg font-bold hover:bg-brand-accent/10 hover:border-brand-accent/50 hover:text-brand-accent-light transition-all"
                  >
                    {style}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[10px] uppercase tracking-[0.2em] font-bold text-slate-500 mb-3 block">Aspect Ratio</label>
              <div className="flex gap-2">
                {[
                  { label: '1:1', w: 'w-3', h: 'h-3' },
                  { label: '16:9', w: 'w-5', h: 'h-3', active: true },
                  { label: '9:16', w: 'w-3', h: 'h-5' }
                ].map((item) => (
                  <button 
                    key={item.label}
                    className={cn(
                      "flex-1 border py-2 rounded-lg flex flex-col items-center gap-1 transition-all",
                      item.active 
                        ? "border-brand-accent/50 bg-brand-accent/10 text-brand-accent-light" 
                        : "border-slate-700 bg-slate-800/40 text-slate-500 hover:border-slate-600"
                    )}
                  >
                    <div className={cn(
                      item.w, item.h, 
                      "border", 
                      item.active ? "border-brand-accent-light bg-brand-accent-light/20" : "border-slate-400"
                    )}></div>
                    <span className="text-[10px] font-bold">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          <div className="mt-auto pt-4">
            <button 
              disabled={isGenerating || credits <= 0 || !prompt.trim()}
              onClick={handleGenerate}
              className="w-full py-4 bg-brand-accent hover:bg-indigo-500 disabled:opacity-50 text-white font-bold rounded-xl shadow-lg shadow-brand-accent/20 transition-all flex items-center justify-center gap-2 group"
            >
              {isGenerating ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Wand2 className="w-5 h-5 group-hover:rotate-12 transition-transform" />
              )}
              {isGenerating ? 'Architecting...' : 'Generate (1 Credit)'}
            </button>
          </div>
        </aside>

        {/* Generation Viewport */}
        <main className="flex-1 bg-brand-bg p-6 lg:p-8 flex flex-col overflow-hidden">
          <header className="flex justify-between items-center mb-6">
            <div className="flex gap-4">
              <button className="text-sm font-bold text-white border-b-2 border-brand-accent pb-2 tracking-tight uppercase">Latest Results</button>
              <button className="text-sm font-bold text-slate-600 pb-2 hover:text-slate-300 transition-colors tracking-tight uppercase">Shared</button>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-[10px] text-slate-600 font-mono hidden sm:block">Engine: Lumina-Gen-Alpha</span>
              <div className="flex bg-slate-900 border border-slate-800 rounded-lg p-1">
                <button className="p-1.5 bg-slate-800 rounded shadow-sm text-white">
                  <ImageIcon className="w-4 h-4" />
                </button>
                <button className="p-1.5 text-slate-600 hover:text-slate-400">
                  <History className="w-4 h-4" />
                </button>
              </div>
            </div>
          </header>

          {/* Main Visual Display */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 flex-1 overflow-hidden">
             {/* Primary Card (Always shows current or placeholder) */}
             <div className="relative group bg-slate-900 rounded-2xl overflow-hidden border border-brand-border shadow-2xl flex flex-col col-span-1 md:col-span-1">
                <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/80 opacity-60 pointer-events-none"></div>
                <div className="w-full h-full bg-[#1A1A1E] flex flex-col">
                  {generatedImage || isGenerating ? (
                    <div className="flex-1 relative">
                       {isGenerating ? (
                          <div className="w-full h-full bg-gradient-to-br from-indigo-900/20 via-slate-900 to-purple-900/20 flex flex-col items-center justify-center p-12 text-center">
                            <div className="w-12 h-12 bg-indigo-600/20 rounded-full flex items-center justify-center mx-auto mb-4 relative">
                              <div className="w-2 h-2 bg-brand-accent-light rounded-full animate-pulse"></div>
                              <div className="absolute inset-0 border border-brand-accent/20 rounded-full scale-150 animate-ping"></div>
                            </div>
                            <p className="text-brand-accent-light text-xs font-bold uppercase tracking-widest">Architecting Reality</p>
                            <p className="text-[10px] text-slate-500 mt-2 font-mono">Initializing Neural Synthesis...</p>
                          </div>
                       ) : (
                          <motion.img 
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            src={generatedImage!} 
                            className="w-full h-full object-cover" 
                            alt="Generated Output"
                            referrerPolicy="no-referrer"
                          />
                       )}
                    </div>
                  ) : (
                    <div className="flex-1 bg-gradient-to-br from-indigo-900/10 via-brand-bg to-purple-900/10 flex items-center justify-center p-12">
                       <div className="w-full h-full border border-dashed border-slate-800 rounded-2xl flex items-center justify-center">
                         <div className="text-center opacity-40">
                           <Sparkles className="w-10 h-10 text-slate-600 mx-auto mb-4" />
                           <p className="text-slate-600 text-[10px] font-bold uppercase tracking-[0.2em]">Viewport Waiting</p>
                         </div>
                       </div>
                    </div>
                  )}
                </div>
                {generatedImage && !isGenerating && (
                  <div className="absolute bottom-4 left-4 right-4 flex justify-between items-center z-10">
                    <span className="text-[10px] font-mono text-slate-500 uppercase">SYNTH-ID: {Math.random().toString(36).substring(2, 9).toUpperCase()}</span>
                    <div className="flex gap-2">
                       <a 
                        href={generatedImage} 
                        download="lumina-architect.png"
                        className="p-2 bg-white/10 backdrop-blur-md border border-white/20 rounded-lg text-white hover:bg-brand-accent transition-all"
                       >
                        <Download className="w-4 h-4" />
                      </a>
                      <button className="p-2 bg-white/10 backdrop-blur-md border border-white/20 rounded-lg text-white hover:bg-brand-accent transition-all">
                        <Share2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
             </div>

             {/* Secondary/History Grid */}
             <div className="grid grid-cols-2 grid-rows-2 gap-4 flex-1">
                {history.length > 0 ? (
                  history.slice(1, 5).map((gen, idx) => (
                    <motion.div 
                      key={gen.id || idx}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      onClick={() => setGeneratedImage(gen.imageUrl)}
                      className="relative group bg-slate-900 rounded-xl overflow-hidden border border-brand-border cursor-pointer hover:border-brand-accent/40 transition-all shadow-xl"
                    >
                      <img 
                        src={gen.imageUrl} 
                        className="w-full h-full object-cover" 
                        alt="History item"
                        referrerPolicy="no-referrer"
                      />
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center p-4">
                         <p className="text-[8px] font-mono text-white text-center line-clamp-3 leading-tight">{gen.prompt}</p>
                      </div>
                    </motion.div>
                  ))
                ) : (
                  // Placeholder empty states
                  [1, 2, 3, 4].map((i) => (
                    <div key={i} className="relative group bg-slate-900/50 rounded-xl overflow-hidden border border-brand-border opacity-20 flex items-center justify-center">
                       <div className="w-6 h-6 border border-slate-700 rounded rotate-45"></div>
                    </div>
                  ))
                )}
             </div>
          </div>

          <footer className="mt-8 flex items-center justify-center gap-4">
            <span className="text-[10px] text-slate-700 uppercase tracking-[0.3em] font-bold">
              {isGenerating ? 'Neural Processing Active' : 'System Ready'}
            </span>
            {isGenerating && (
              <div className="flex gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-brand-accent animate-bounce"></div>
                <div className="w-1.5 h-1.5 rounded-full bg-brand-accent animate-bounce [animation-delay:0.2s]"></div>
                <div className="w-1.5 h-1.5 rounded-full bg-brand-accent animate-bounce [animation-delay:0.4s]"></div>
              </div>
            )}
          </footer>
        </main>
      </div>
    </div>
  );
}
