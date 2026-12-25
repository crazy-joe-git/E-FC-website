import BeforeAfter from '@/components/BeforeAfter';
import Booking from '@/components/Booking';
import Contact from '@/components/Contact';
import Faq from '@/components/Faq';
import Header from '@/components/Header';
import Hero from '@/components/Hero';
import MobileBar from '@/components/MobileBar';
import Referral from '@/components/Referral';
import Reviews from '@/components/Reviews';
import Services from '@/components/Services';
import TestBanner from '@/components/TestBanner';
import TikTok from '@/components/TikTok';
import Track from '@/components/Track';
import { BasketProvider } from '@/lib/basket';

export default function App() {
  return (
    <BasketProvider>
      <a href="#services" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-ice focus:p-4 focus:text-navy-900">
        Skip to services
      </a>
      <TestBanner />
      <Header />
      <main>
        <Hero />
        <Services />
        <Booking />
        <Track />
        <BeforeAfter />
        <TikTok />
        <Reviews />
        <Referral />
        <Faq />
      </main>
      <Contact />
      <MobileBar />
    </BasketProvider>
  );
}
