import Link from 'next/link';
import Pricing from './Pricing';
import styles from './public-pricing.module.css';

export default function PublicPricing(){
  return <>
    <Pricing/>
    <nav className={'container '+styles.legal} aria-label="Pricing policies">
      <Link href="/terms">Terms and Conditions</Link>
      <Link href="/privacy">Privacy Policy</Link>
      <Link href="/refund-policy">Refund Policy</Link>
      <Link href="/contact">Contact</Link>
    </nav>
  </>;
}
