import { bankAccountLabel } from "../data/bankAccounts.js";
import { otherBankOf } from "../utils/storeBanks.js";

// The bank's name under an amount, only when it isn't the store's own bank
const OtherBankLabel = ({ entry, storeBanks }) => {
  const bank = otherBankOf(entry, storeBanks);
  if (!bank || !(Number(entry.bank) || Number(entry.upi))) return null;
  return (
    <div className="mt-0.5 text-[10px] font-semibold not-italic text-purple-700 whitespace-nowrap" title={bank}>
      {bankAccountLabel(bank)}
    </div>
  );
};

export default OtherBankLabel;
