import { useEffect } from "react";
import { useAudio } from "@/lib/stores/useAudio";

export function SoundManager() {
  const { setBackgroundMusic, setHitSound, setSuccessSound, isMuted } = useAudio();
  
  // Sound starts off, so nothing is downloaded until the player turns it on.
  useEffect(() => {
    if (isMuted) {
      useAudio.getState().backgroundMusic?.pause();
      return;
    }
    let bgMusic = useAudio.getState().backgroundMusic;
    if (!bgMusic) {
      bgMusic = new Audio("/sounds/background.mp3");
      bgMusic.loop = true;
      bgMusic.volume = 0.3;
      setBackgroundMusic(bgMusic);
      setHitSound(new Audio("/sounds/hit.mp3"));
      setSuccessSound(Object.assign(new Audio("/sounds/success.mp3"), { volume: 0.5 }));
    }
    bgMusic.play().catch(() => {});
  }, [isMuted, setBackgroundMusic, setHitSound, setSuccessSound]);

  useEffect(() => () => useAudio.getState().backgroundMusic?.pause(), []);

  return null;
}
