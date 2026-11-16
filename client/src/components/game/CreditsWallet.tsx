import AccountCoinBalance from '../account/AccountCoinBalance';
import CoinIcon from './CoinIcon';

interface CreditsWalletProps {
  points: number;
  /** PC: placa em tamanho cheio, em vez da versão fina do celular. */
  wide?: boolean;
}

/** The competition's credits on the same plate as the account's coins on the home, with the credit chip and a slimmer size. */
export default function CreditsWallet({ points, wide = false }: CreditsWalletProps) {
  return <AccountCoinBalance value={points} unit="créditos" icon={<CoinIcon size={wide ? 26 : 20} className="mr-0" />} compact={!wide} />;
}
