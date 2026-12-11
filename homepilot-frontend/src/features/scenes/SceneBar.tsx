import { Sparkles } from 'lucide-react'
import { useToast } from '../../components/toast'
import { useRunScene, useScenes } from './useScenes'

/** Panodaki hızlı sahne düğmeleri. */
export function SceneBar() {
  const { data: scenes } = useScenes()
  const run = useRunScene()
  const toast = useToast()

  if (!scenes?.length) return null
  return (
    <section aria-label="Sahneler" className="flex flex-wrap items-center gap-2">
      <span className="mr-1 flex items-center gap-1 text-sm font-medium text-slate-600">
        <Sparkles size={16} aria-hidden /> Sahneler
      </span>
      {scenes.map((scene) => {
        const running = run.isPending && run.variables?.id === scene.id
        return (
          <button
            key={scene.id}
            type="button"
            disabled={running}
            onClick={() =>
              run.mutate(scene, {
                onSuccess: (r) =>
                  r.failed.length > 0
                    ? toast({ message: `${r.failed.length} cihaz ayarlanamadı`, level: 'WARNING' })
                    : toast({ message: `‘${scene.name}’ sahnesi uygulandı` }),
                onError: (e) => toast({ message: e.message, level: 'WARNING' }),
              })
            }
            className="rounded-full border border-slate-300 bg-white px-4 py-1.5 text-sm font-medium text-slate-800 shadow-sm hover:bg-slate-50 disabled:opacity-50"
          >
            {scene.name}
          </button>
        )
      })}
    </section>
  )
}
