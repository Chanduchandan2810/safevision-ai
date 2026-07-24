'use client';

// ============================================================
// SafeVision AI — Public Footer
// ============================================================

import React from 'react';
import { Shield, Phone, Mail, MapPin } from 'lucide-react';
import Link from 'next/link';

export default function PublicFooter() {
  return (
    <footer className="bg-[#0a0e1a] border-t border-white/5 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="md:col-span-1">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/20 to-purple-500/20 border border-cyan-500/20 flex items-center justify-center">
                <Shield className="w-5 h-5 text-cyan-400" />
              </div>
              <div>
                <span className="text-lg font-bold text-white">SafeVision AI</span>
              </div>
            </div>
            <p className="text-sm text-slate-500 leading-relaxed">
              AI-powered missing person detection system helping reunite families through advanced facial recognition and public collaboration.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-sm font-semibold text-white mb-4">Quick Links</h4>
            <div className="space-y-2">
              <Link href="/missing-persons" className="block text-sm text-slate-400 hover:text-cyan-400 transition-colors">Missing Persons</Link>
              <Link href="/report-sighting" className="block text-sm text-slate-400 hover:text-cyan-400 transition-colors">Report a Sighting</Link>
              <Link href="/police/login" className="block text-sm text-slate-400 hover:text-cyan-400 transition-colors">Police Portal</Link>
            </div>
          </div>

          {/* Emergency */}
          <div>
            <h4 className="text-sm font-semibold text-white mb-4">Emergency Contacts</h4>
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm text-slate-400">
                <Phone className="w-4 h-4 text-red-400" />
                <span>Police: <a href="tel:100" className="text-white font-semibold">100</a></span>
              </div>
              <div className="flex items-center gap-2 text-sm text-slate-400">
                <Phone className="w-4 h-4 text-red-400" />
                <span>Emergency: <a href="tel:112" className="text-white font-semibold">112</a></span>
              </div>
              <div className="flex items-center gap-2 text-sm text-slate-400">
                <Phone className="w-4 h-4 text-amber-400" />
                <span>Women: <a href="tel:1091" className="text-white font-semibold">1091</a></span>
              </div>
              <div className="flex items-center gap-2 text-sm text-slate-400">
                <Phone className="w-4 h-4 text-amber-400" />
                <span>Child: <a href="tel:1098" className="text-white font-semibold">1098</a></span>
              </div>
            </div>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-sm font-semibold text-white mb-4">Contact Us</h4>
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm text-slate-400">
                <Mail className="w-4 h-4 text-cyan-400" />
                <span>support@safevision.ai</span>
              </div>
              <div className="flex items-start gap-2 text-sm text-slate-400">
                <MapPin className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <span>SafeVision AI HQ, Mumbai, Maharashtra, India</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-8 pt-6 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-slate-600">© 2026 SafeVision AI. All rights reserved.</p>
          <p className="text-xs text-slate-600">Powered by AI • Face Recognition • Community Collaboration</p>
        </div>
      </div>
    </footer>
  );
}
