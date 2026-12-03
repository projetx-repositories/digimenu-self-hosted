
import { useEffect, useState, useCallback, useRef } from 'react';
import { logger } from "@/utils/logger";

interface NotificationSound {
  play: () => void;
}

export function useNotificationSound(isEnabled: boolean = true) {
  const [notificationSound, setNotificationSound] = useState<NotificationSound | null>(null);
  const lastNotificationTime = useRef<number>(0);

  // Initialize notification sound with Web Audio API
  useEffect(() => {
    if (!isEnabled) return;

    try {
      const AudioContextClass =
        window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) {
        logger.warn("Audio Context non supporté par ce navigateur");
        return;
      }

      const audioContext = new AudioContextClass();
      
      const createDoorbellSound = async () => {
        try {
          // Resume audio context if necessary (Chrome policy)
          if (audioContext.state === 'suspended') {
            await audioContext.resume();
          }

          const oscillator1 = audioContext.createOscillator();
          const oscillator2 = audioContext.createOscillator();
          const gainNode = audioContext.createGain();
          
          oscillator1.connect(gainNode);
          oscillator2.connect(gainNode);
          gainNode.connect(audioContext.destination);
          
          // Doorbell sounds (Do and Mi)
          oscillator1.frequency.setValueAtTime(523.25, audioContext.currentTime);
          oscillator2.frequency.setValueAtTime(659.25, audioContext.currentTime);
          
          oscillator1.type = 'sine';
          oscillator2.type = 'sine';
          
          // Sound envelope
          gainNode.gain.setValueAtTime(0, audioContext.currentTime);
          gainNode.gain.linearRampToValueAtTime(0.3, audioContext.currentTime + 0.1);
          gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.8);
          
          oscillator1.start(audioContext.currentTime);
          oscillator2.start(audioContext.currentTime);
          oscillator1.stop(audioContext.currentTime + 0.8);
          oscillator2.stop(audioContext.currentTime + 0.8);
        } catch (error) {
          logger.error("Erreur lors de la lecture du son de notification", { error });
        }
      };

      setNotificationSound({
        play: createDoorbellSound
      });
    } catch (error) {
      logger.error("Erreur lors de l'initialisation du contexte audio", { error });
    }
  }, [isEnabled]);

  // Play notification sound with throttling
  const playNotificationSound = useCallback(() => {
    if (!isEnabled || !notificationSound) return;

    const now = Date.now();
    // Limit sounds to maximum 1 per second
    if (now - lastNotificationTime.current < 1000) return;

    try {
      notificationSound.play();
      lastNotificationTime.current = now;
    } catch (error) {
      logger.error("Erreur lors de la lecture du son", { error });
    }
  }, [isEnabled, notificationSound]);

  return { playNotificationSound };
}
