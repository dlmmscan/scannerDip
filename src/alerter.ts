import { Telegraf } from 'telegraf';
import { AlertSignal, SignalSource } from './types';

// ─── Formatters ─────────────────────────────────────────────────────────────

function fmtNum(n: number): string {
  if (Math.abs(n) >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (Math.abs(n) >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (Math.abs(n) >= 1e3) return (n / 1e3).toFixed(2) + 'K';
  return n.toFixed(2);
}

function fmtPct(pct: number): string {
  return (pct >= 0 ? '+' : '') + pct.toFixed(2) + '%';
}

function fmtBool(v: boolean): string {
  return v ? 'yes' : 'no';
}

// ─── Message builder ────────────────────────────────────────────────────────

export function buildAlertMessage(signal: AlertSignal, source: SignalSource): string {
  const label = source === 'signal' ? '🔔 SIGNAL' : '📈 TRENDING';

  const lines = [
    `${label} — $${signal.symbol}`,
    `CA: ${signal.mint}`,
    ``,
    `mcap $${fmtNum(signal.marketCap)} · vol24h $${fmtNum(signal.volume24h)} · liq $${fmtNum(signal.liquidity)} · holders ${signal.holders}`,
    `Δ5m ${fmtPct(signal.priceChange5m)} · Δ1h ${fmtPct(signal.priceChange1h)} · vsATH ${fmtPct(-signal.vsAthPct)}`,
    ``,
    `Safety:`,
    `rug ${fmtBool(signal.rug)} · top10 ${signal.top10HolderRate}% · dev ${signal.devTeamHoldRate}% · insider ${signal.insiderRate}% · bundler ${signal.bundlerRate}% · entramp ${signal.entrampmentRate}%`,
    `sniper ${signal.sniperCount} · bot-degen ${signal.botDegenCount} · smart-degen ${signal.smartDegenCount} · renowned ${signal.renownedCount}`,
    `renounced mint/freeze: ${fmtBool(signal.renouncedMint)}/${fmtBool(signal.renouncedFreeze)} · wash: ${fmtBool(signal.isWashTrading)} · social: ${fmtBool(signal.social)}`,
    ``,
    `5m SuperTrend: 🟢 BULLISH`,
    `Price: $${signal.supertrend.price.toExponential(2)} above ST line $${signal.supertrend.line.toExponential(2)}`,
    `StochRSI: %K ${signal.stochrsi.k.toFixed(2)} crossed above %D ${signal.stochrsi.d.toFixed(2)} (not overbought)`,
    ``,
    `Chart: ${signal.chartUrl}`,
  ];

  return lines.join('\n');
}

// ─── Alerter ────────────────────────────────────────────────────────────────

export class Alerter {
  private bot: Telegraf | null = null;
  private chatId: string;
  private sendEnabled: boolean;

  constructor(botToken: string, chatId: string, sendEnabled: boolean) {
    this.chatId = chatId;
    this.sendEnabled = sendEnabled;
    if (sendEnabled && botToken) {
      this.bot = new Telegraf(botToken);
    }
  }

  async sendAlert(signal: AlertSignal, source: SignalSource): Promise<boolean> {
    const msg = buildAlertMessage(signal, source);

    console.log(`[ALERT] ${source.toUpperCase()} alert for $${signal.symbol} (${signal.mint.slice(0, 8)})`);
    console.log(msg);
    console.log('─'.repeat(60));

    if (!this.sendEnabled) {
      console.log('[ALERT] Dry-run mode — message NOT sent');
      return true;
    }

    if (!this.bot) {
      console.error('[ALERT] Telegram bot not initialized — check TELEGRAM_BOT_TOKEN');
      return false;
    }

    try {
      await this.bot.telegram.sendMessage(this.chatId, msg, { parse_mode: 'Markdown' });
      console.log(`[ALERT] ✅ Sent: $${signal.symbol}`);
      return true;
    } catch (err) {
      console.error(`[ALERT] ❌ Failed to send: ${err}`);
      return false;
    }
  }

  async sendTestMessage(): Promise<boolean> {
    const msg = '🧪 *Test Message*\\n\\nBot is running correctly!';

    if (!this.sendEnabled) {
      console.log('[ALERT] Dry-run — test message NOT sent');
      return true;
    }

    if (!this.bot) {
      console.error('[ALERT] Bot not initialized');
      return false;
    }

    try {
      await this.bot.telegram.sendMessage(this.chatId, msg, { parse_mode: 'Markdown' });
      return true;
    } catch (err) {
      console.error('[ALERT] Test message failed:', err);
      return false;
    }
  }

  async stop(): Promise<void> {
    if (this.bot) await this.bot.stop();
  }
}

export default Alerter;