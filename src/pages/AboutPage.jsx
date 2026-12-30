import React, { useEffect, useState } from 'react';
import { Facebook, Instagram, Twitter, Linkedin } from "lucide-react";
import { Cross as Target } from "../components/animate-ui/icons/cross";
import { Sparkles as Telescope } from "../components/animate-ui/icons/sparkles";
import { CheckCheck as Shield } from "../components/animate-ui/icons/check-check";
import { Users } from "../components/animate-ui/icons/users";
import { PlugZap as Zap } from "../components/animate-ui/icons/plug-zap";
import { BadgeCheck as Award } from "../components/animate-ui/icons/badge-check";
import { Link as LinkIcon } from "../components/animate-ui/icons/link";
import { Layers as Briefcase } from "../components/animate-ui/icons/layers";
import { Download } from "../components/animate-ui/icons/download";
import { AnimateStaggerContainer, AnimateStaggerItem, AnimateIn, AnimatedText, AnimateReveal } from '../components/AnimateLoad';
import { ScrollReveal } from '../components/ScrollReveal';
import { GlareHover } from '../components/GlareHover';
import { getPublishedContent } from '../lib/publicContent';

const DEFAULT_HANDBOOK = {
    title: 'Download Faculty Handbook',
    description: 'Get the complete guide to our programmes, course outlines, registration guidelines, graduation requirements and more.',
    url: '',
};

const Handbook3DBook = () => (
    <div className="relative flex-shrink-0 w-24 h-32 group cursor-pointer" style={{ perspective: '700px' }}>
        {/* Ground shadow */}
        <div className="absolute -bottom-2 left-2 right-1 h-3 rounded-full bg-indigo-950/25 dark:bg-black/50 blur-sm transition-transform duration-300 group-hover:scale-105" />

        {/* 3D Book */}
        <div
            className="relative w-full h-full transition-transform duration-300 ease-out group-hover:-translate-y-1"
            style={{
                transformStyle: 'preserve-3d',
                transform: 'rotateY(-22deg) rotateX(4deg)',
            }}
        >
            {/* Right page edges */}
            <div
                className="absolute top-[2px] bottom-[2px] -right-[7px] w-[10px] rounded-r-[2px] border-y border-r border-slate-300/80"
                style={{
                    background: 'repeating-linear-gradient(90deg, #f8fafc 0px, #f8fafc 2px, #e2e8f0 2px, #e2e8f0 3px)',
                    transform: 'rotateY(90deg) translateZ(1px)',
                    transformOrigin: 'left center',
                }}
            />
            {/* Bottom page edges */}
            <div
                className="absolute left-[3px] right-0 -bottom-[6px] h-[8px] rounded-b-[2px] border-x border-b border-slate-300/70"
                style={{
                    background: 'repeating-linear-gradient(180deg, #f8fafc 0px, #f8fafc 2px, #e2e8f0 2px, #e2e8f0 3px)',
                    transform: 'rotateX(-90deg)',
                    transformOrigin: 'top center',
                }}
            />
            {/* Left spine */}
            <div
                className="absolute top-0 bottom-0 left-0 w-[12px] rounded-l-[4px] bg-gradient-to-r from-indigo-950 via-indigo-900 to-indigo-800 border-r border-indigo-700/60"
                style={{
                    transform: 'rotateY(-90deg) translateZ(0px)',
                    transformOrigin: 'left center',
                }}
            />
            {/* Front cover */}
            <div className="relative w-full h-full rounded-r-md rounded-l-[3px] bg-gradient-to-br from-indigo-800 via-indigo-900 to-slate-950 shadow-2xl border border-indigo-600/40 flex flex-col items-center justify-center px-2 py-3 overflow-hidden">
                {/* Spine crease highlight */}
                <div className="absolute top-0 bottom-0 left-[6px] w-[2px] bg-white/15" />
                <div className="absolute top-0 bottom-0 left-[8px] w-[1px] bg-black/30" />
                {/* Subtle cover sheen */}
                <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/5 to-white/15 pointer-events-none" />
                {/* Decorative top & bottom gold rules */}
                <div className="w-10 h-[1.5px] bg-amber-300/60 rounded-full mb-2 relative z-10" />
                <img
                    src="/logo.png"
                    alt="FOSSA Handbook Logo"
                    className="w-12 h-12 object-contain drop-shadow-md relative z-10"
                />
                <span className="mt-2 text-[7px] font-extrabold uppercase tracking-[0.18em] text-amber-200/90 text-center leading-tight relative z-10">
                    Faculty<br />Handbook
                </span>
                <div className="w-10 h-[1.5px] bg-amber-300/60 rounded-full mt-2 relative z-10" />
            </div>
        </div>
    </div>
);

export const AboutPage = () => {
    const [handbook, setHandbook] = useState(DEFAULT_HANDBOOK);

    useEffect(() => {
        let active = true;
        getPublishedContent('site-content')
            .then((items) => {
                if (!active) return;
                const match = items.find((item) => /handbook/i.test(String(item.category || '')) || /handbook/i.test(String(item.title || '')));
                if (match) {
                    setHandbook({
                        title: match.title || DEFAULT_HANDBOOK.title,
                        description: match.description || DEFAULT_HANDBOOK.description,
                        url: match.url || '',
                    });
                }
            })
            .catch(() => {
                // Keep default handbook state when published content isn't configured yet
            });
        return () => { active = false; };
    }, []);
    const coreValues = [
        { 
            title: 'Excellence', 
            description: 'We will continue to set our sights and standards high.', 
            icon: Award, 
            color: 'text-purple-600', 
            bg: 'bg-purple-100',
            darkColor: 'dark:text-purple-400',
            darkBg: 'dark:bg-purple-900/30'
        },
        { 
            title: 'Collegiality', 
            description: 'We will maintain an inclusive and supportive yet challenging environment that attracts the best students, staff and faculty, working together with mutual respect.', 
            icon: Users, 
            color: 'text-green-600', 
            bg: 'bg-green-100',
            darkColor: 'dark:text-green-400',
            darkBg: 'dark:bg-green-900/30'
        },
        { 
            title: 'Sustainability', 
            description: 'We will maintain our self-sufficiency by seeking efficiencies and being entrepreneurial in our approach to challenges.', 
            icon: Shield, 
            color: 'text-slate-600', 
            bg: 'bg-slate-100',
            darkColor: 'dark:text-slate-400',
            darkBg: 'dark:bg-slate-800'
        },
        { 
            title: 'Achievement', 
            description: 'We will capitalise on our distinctive strengths and unique opportunities to excel in an increasingly competitive world.', 
            icon: Briefcase, 
            color: 'text-amber-600', 
            bg: 'bg-amber-100',
            darkColor: 'dark:text-amber-400',
            darkBg: 'dark:bg-amber-900/30'
        },
        { 
            title: 'Innovation', 
            description: 'We will be creative in our efforts to achieve our objectives.', 
            icon: Zap, 
            color: 'text-blue-600', 
            bg: 'bg-blue-100',
            darkColor: 'dark:text-blue-400',
            darkBg: 'dark:bg-blue-900/30'
        },
        { 
            title: 'Collaboration', 
            description: 'We will initiate mutually beneficial relationships with a variety of partners to ensure development of facilities, programmes and research for community development and service.', 
            icon: LinkIcon, 
            color: 'text-indigo-600', 
            bg: 'bg-indigo-100',
            darkColor: 'dark:text-indigo-400',
            darkBg: 'dark:bg-indigo-900/30'
        },
        { 
            title: 'Relevance', 
            description: 'We will seek to continually improve our programs, ensuring that they are appealing and well suited to the society and development, equipping our graduates for successful career and future.', 
            icon: Target, 
            color: 'text-emerald-600', 
            bg: 'bg-emerald-100',
            darkColor: 'dark:text-emerald-400',
            darkBg: 'dark:bg-emerald-900/30'
        },
    ];

    return (
        <div className="max-w-7xl mx-auto px-6 py-12 text-left">
            
            {/* Hero Section */}
            <section className="mb-16">
                <div className="flex flex-col md:flex-row gap-12 items-center">
                    <div className="flex-1">
                        <AnimateIn direction="down" delay={0.05}>
                            <p className="text-indigo-700 dark:text-indigo-400 font-semibold text-sm mb-4 uppercase tracking-wider">About The Faculty</p>
                            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-slate-900 dark:text-white leading-tight mb-6">
                                <AnimatedText text="About the Faculty of Science" />
                            </h1>
                            <p className="text-lg text-slate-600 dark:text-slate-400 mb-8 max-w-xl">
                                The Faculty of Science at Adeleke University is committed to excellence in teaching, research, innovation and community impact. We provide a dynamic environment where knowledge thrives and future leaders are built.
                            </p>
                            <div className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-800 rounded-full">
                                <Shield className="w-5 h-5 text-indigo-700 dark:text-indigo-400" animateOnHover={true} animateOnTap={true} />
                                <span className="font-semibold text-slate-900 dark:text-white text-sm">Adeleke University</span>
                            </div>
                        </AnimateIn>
                    </div>
                    <div className="flex-1 w-full">
                        <AnimateIn direction="scale" delay={0.15}>
                            <img 
                                src="/day.png" 
                                alt="Faculty of Science Building" 
                                className="rounded-2xl shadow-xl w-full object-cover aspect-[4/3] transform hover:scale-[1.02] transition-transform duration-500 dark:hidden"
                            />
                            <img 
                                src="/night.png" 
                                alt="Faculty of Science Building" 
                                className="rounded-2xl shadow-xl w-full object-cover aspect-[4/3] transform hover:scale-[1.02] transition-transform duration-500 hidden dark:block"
                            />
                        </AnimateIn>
                    </div>
                </div>
            </section>

            {/* Scroll Reveal Quote Block */}
            <section className="my-16 px-6 md:px-12 py-16 bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800/85 rounded-[2.5rem] text-center shadow-sm">
                <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-[0.25em] mb-4">Core Philosophy</p>
                <ScrollReveal
                    baseOpacity={0.15}
                    enableBlur={true}
                    baseRotation={2}
                    blurStrength={8}
                    containerClassName="max-w-4xl mx-auto"
                    textClassName="text-2xl md:text-3xl lg:text-4xl font-extrabold text-slate-800 dark:text-slate-100 leading-relaxed tracking-tight"
                >
                    Science is not merely a collection of facts; it is a quest for persistent truth, an active culture of infinite innovation, and a collaborative journey to shape the future of our society in an increasingly complex world.
                </ScrollReveal>
            </section>

            {/* About the Faculty Content */}
            <AnimateIn direction="up" delay={0.2} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 md:p-12 mb-12 shadow-sm transition-colors duration-200">
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">About the Faculty</h2>
                <div className="space-y-6 text-slate-600 dark:text-slate-300 leading-relaxed text-[1.05rem]">
                    <p>
                        The Faculty of Science is one of the founding faculties of Adeleke University, Ede, Osun State, Nigeria, having commenced academic operations in 2011. From its early foundation in Computer Science and Basic Sciences—covering Biological Sciences, Chemistry, and Physics—the Faculty has grown steadily into a vibrant centre for scientific discovery, innovation, and academic conferences.
                    </p>
                    <p>
                        Our curriculum blends rigorous theoretical foundations with hands-on laboratory and technical training to prepare students for real-world impact across academia, industry, healthcare, and technology. Through the dedicated electronic library situated on the second floor of the Faculty of Science building, students and researchers also enjoy access to both offline and online scholarly resources.
                    </p>
                    <p>
                        The Faculty offers National Universities Commission (NUC) approved undergraduate degree programmes across Microbiology, Biochemistry, Physics, Chemistry, Biology, Mathematics, Computer Science, Computer Information System (CIS), and Health Information Management, alongside postgraduate programmes leading to PGD, M.Sc., M.Phil./Ph.D., and Ph.D. degrees.
                    </p>
                    <p>
                        United under the Faculty of Science Students Association (FOSSA), our students actively engage in research, workshops, mentorship, and community service—embodying Adeleke University&apos;s commitment to excellence and dedicated service to humanity.
                    </p>
                </div>
            </AnimateIn>

            {/* Vision and Mission */}
            <AnimateStaggerContainer delay={0.08} className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-12">
                {/* Vision */}
                <AnimateStaggerItem>
                    <GlareHover borderRadius="1rem" style={{ height: '100%' }}>
                        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 md:p-12 shadow-sm flex flex-col h-full transition-colors duration-200 hover:shadow-md">
                            <div className="flex items-center gap-4 mb-6">
                                <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/30 rounded-xl flex items-center justify-center">
                                    <Telescope className="w-6 h-6 text-indigo-700 dark:text-indigo-400" animateOnHover={true} animateOnTap={true} />
                                </div>
                                <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-0">Our Vision</h2>
                            </div>
                            <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-lg flex-grow">
                                Aligned with Adeleke University&apos;s vision, the Faculty of Science aspires to be excelling in high-quality teaching, research, and innovative learning with the capacity to compete globally.
                            </p>
                        </section>
                    </GlareHover>
                </AnimateStaggerItem>

                {/* Mission */}
                <AnimateStaggerItem>
                    <GlareHover borderRadius="1rem" style={{ height: '100%' }}>
                        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 md:p-12 shadow-sm flex flex-col h-full transition-colors duration-200 hover:shadow-md">
                            <div className="flex items-center gap-4 mb-6">
                                <div className="w-12 h-12 bg-purple-50 dark:bg-purple-900/30 rounded-xl flex items-center justify-center">
                                    <Target className="w-6 h-6 text-purple-700 dark:text-purple-400" animateOnHover={true} animateOnTap={true} />
                                </div>
                                <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-0">Our Mission</h2>
                            </div>
                            <div>
                                <p className="font-semibold text-slate-900 dark:text-white mb-4">
                                    The pursuit of truth and preservation, advancement, and transmission of knowledge through high-quality general, professional, and vocational education towards preparing people for dedicated service to humanity.
                                </p>
                                <ul className="space-y-4 text-left">
                                    {[
                                        "Delivering rigorous theory paired with hands-on laboratory and technical training",
                                        "Preparing graduates for impactful careers in academia, industry, healthcare, and technology",
                                        "Advancing high-quality scientific research and academic conferences",
                                        "Fostering cross-disciplinary collaboration and dedicated service to society"
                                    ].map((item, idx) => (
                                        <li key={idx} className="flex gap-3 text-slate-600 dark:text-slate-300">
                                            <div className="mt-1 w-5 h-5 bg-indigo-700 dark:bg-indigo-600 rounded-full flex items-center justify-center flex-shrink-0">
                                                <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                                            </div>
                                            <span className="leading-relaxed">{item}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </section>
                    </GlareHover>
                </AnimateStaggerItem>
            </AnimateStaggerContainer>

            {/* Core Values */}
            <AnimateIn direction="up" delay={0.1}>
                <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 md:p-12 mb-12 shadow-sm transition-colors duration-200">
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Our Core Values (Philosophy)</h2>
                    <p className="text-slate-600 dark:text-slate-400 mb-10">Our core values guide our actions, shape our culture and define our commitment to excellence.</p>
                    
                    <AnimateStaggerContainer delay={0.05} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                        {coreValues.map((value, idx) => (
                            <AnimateStaggerItem key={idx} className="flex gap-4 p-4 border border-slate-100 dark:border-slate-800 rounded-2xl hover:border-indigo-500/30 hover:bg-slate-50/50 dark:hover:bg-slate-800/10 transition-colors duration-300">
                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 mt-1 ${value.bg} ${value.darkBg}`}>
                                    <value.icon className={`w-6 h-6 ${value.color} ${value.darkColor}`} animateOnHover={true} animateOnTap={true} />
                                </div>
                                <div>
                                    <h3 className="font-bold text-slate-900 dark:text-white mb-2">{value.title}</h3>
                                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{value.description}</p>
                                </div>
                            </AnimateStaggerItem>
                        ))}
                    </AnimateStaggerContainer>
                </section>
            </AnimateIn>

            {/* Download Banner */}
            <AnimateIn direction="up" delay={0.15}>
                <section className="bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800/30 rounded-2xl p-8 flex flex-col md:flex-row items-center justify-between gap-8 transition-colors duration-200">
                    <div className="flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left">
                        <Handbook3DBook />
                        <div>
                            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">{handbook.title}</h3>
                            <p className="text-slate-600 dark:text-slate-400 text-sm max-w-md">{handbook.description}</p>
                            {!handbook.url && (
                                <p className="mt-2 text-xs font-medium text-indigo-600/80 dark:text-indigo-300/80">
                                    Admins can publish a downloadable PDF from Admin Console → Website content (category: &ldquo;Faculty Handbook&rdquo;).
                                </p>
                            )}
                        </div>
                    </div>
                    {handbook.url ? (
                        <a
                            href={handbook.url}
                            target="_blank"
                            rel="noreferrer"
                            download
                            className="flex items-center gap-2 px-6 py-3 bg-indigo-700 hover:bg-indigo-800 text-white font-semibold rounded-lg transition-colors flex-shrink-0 shadow-sm"
                        >
                            <Download className="w-5 h-5" animateOnHover={true} animateOnTap={true} />
                            <span>Download Handbook (PDF)</span>
                        </a>
                    ) : (
                        <button
                            type="button"
                            disabled
                            className="flex items-center gap-2 px-6 py-3 bg-indigo-700/60 text-white/90 font-semibold rounded-lg cursor-not-allowed flex-shrink-0"
                        >
                            <Download className="w-5 h-5" />
                            <span>Handbook Coming Soon</span>
                        </button>
                    )}
                </section>
            </AnimateIn>
            
            {/* Social Connect */}
            <AnimateReveal delay={0.25}>
                <section className="text-center mt-12 pb-12">
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-6">Connect With Us</h3>
                    <div className="flex gap-4 justify-center">
                        <a href="#" className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 hover:bg-indigo-600 hover:text-white transition-colors"><Facebook className="w-5 h-5" /></a>
                        <a href="#" className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 hover:bg-indigo-600 hover:text-white transition-colors"><Instagram className="w-5 h-5" /></a>
                        <a href="#" className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 hover:bg-indigo-600 hover:text-white transition-colors"><Twitter className="w-5 h-5" /></a>
                        <a href="#" className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 hover:bg-indigo-600 hover:text-white transition-colors"><Linkedin className="w-5 h-5" /></a>
                    </div>
                </section>
            </AnimateReveal>

        </div>
    );
};
