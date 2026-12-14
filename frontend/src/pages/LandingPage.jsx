import { Link } from 'react-router-dom';
import { FileText, Zap, Shield, CheckCircle, ArrowRight, Sparkles } from 'lucide-react';

const LandingPage = () => {
  return (
    <div className="flex flex-col min-h-screen">
      {/* Hero Section */}
      <section className="relative pt-32 pb-20 px-6 md:px-12 flex flex-col items-center text-center overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/20 rounded-full blur-[120px] -z-10" />
        
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass border border-primary/30 text-primary text-sm font-medium mb-8 fade-in">
          <Sparkles className="w-4 h-4" />
          Powered by Advanced AI
        </div>
        
        <h1 className="text-5xl md:text-7xl font-bold max-w-4xl leading-tight mb-6 fade-in" style={{ animationDelay: '0.1s' }}>
          Craft the Perfect Resume with <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">AI Precision</span>
        </h1>
        
        <p className="text-lg md:text-xl text-text-secondary max-w-2xl mb-10 fade-in" style={{ animationDelay: '0.2s' }}>
          Stand out from the crowd. Our AI analyzes job descriptions, optimizes your content, and ensures your resume beats Applicant Tracking Systems (ATS).
        </p>
        
        <div className="flex flex-col sm:flex-row gap-4 fade-in" style={{ animationDelay: '0.3s' }}>
          <Link to="/builder" className="btn btn-primary text-lg px-8 py-4 flex items-center justify-center gap-2 group">
            Build Your Resume
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </Link>
          <Link to="/ats" className="btn glass border-bg-tertiary text-lg px-8 py-4 flex items-center justify-center gap-2 hover:bg-bg-tertiary transition-colors">
            Try ATS Analyzer
          </Link>
        </div>
        
        {/* Mockup Preview */}
        <div className="mt-20 w-full max-w-5xl glass rounded-2xl border border-bg-tertiary p-2 shadow-2xl fade-in slide-up" style={{ animationDelay: '0.4s' }}>
           <div className="bg-bg-primary rounded-xl h-[400px] md:h-[600px] flex items-center justify-center relative overflow-hidden">
             {/* Abstract representation of the app */}
             <div className="absolute inset-0 bg-gradient-to-b from-transparent to-bg-primary/90 z-10" />
             <div className="grid grid-cols-2 gap-8 w-full max-w-3xl p-8 opacity-50">
               <div className="space-y-4">
                 <div className="h-4 bg-bg-tertiary rounded w-3/4"></div>
                 <div className="h-32 bg-bg-tertiary rounded w-full"></div>
                 <div className="h-4 bg-bg-tertiary rounded w-1/2"></div>
                 <div className="h-20 bg-bg-tertiary rounded w-full"></div>
               </div>
               <div className="space-y-4">
                 <div className="h-64 bg-primary/20 rounded-xl w-full border border-primary/30"></div>
                 <div className="h-12 bg-accent/20 rounded w-full"></div>
               </div>
             </div>
           </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-24 px-6 md:px-12 relative border-t border-white/5">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-5xl font-bold mb-4">Why Choose Our Platform?</h2>
            <p className="text-text-secondary text-lg max-w-2xl mx-auto">
              Everything you need to land your dream job, packed into one powerful platform.
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              { icon: Zap, title: 'AI Content Generation', desc: 'Generate professional summaries, bullet points, and cover letters instantly tailored to your role.' },
              { icon: Shield, title: 'ATS Optimization', desc: 'Scan your resume against specific job descriptions to ensure you pass automated filters.' },
              { icon: FileText, title: 'Premium Templates', desc: 'Choose from professionally designed, ATS-friendly templates that look stunning.' }
            ].map((feature, i) => (
              <div key={i} className="glass card hover:-translate-y-2 transition-transform duration-300">
                <div className="bg-primary/20 w-14 h-14 rounded-xl flex items-center justify-center mb-6">
                  <feature.icon className="text-primary w-7 h-7" />
                </div>
                <h3 className="text-xl font-semibold mb-3">{feature.title}</h3>
                <p className="text-text-secondary">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default LandingPage;
