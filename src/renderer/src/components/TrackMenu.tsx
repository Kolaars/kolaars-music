/**
 * The "…" menu attached to every track.
 *
 * It is the single place that knows how to play, queue, favourite, download,
 * attribute, reveal and remove a track — so every list in the app gets the same
 * behaviour for free.
 */

import { useMemo, useState, type JSX } from 'react'
import type { Track } from '@shared/types'
import { api } from '../lib/api'
import { isExternalBlocked, openExternalTrack } from '../lib/external'
import { useApp, useIsFavorite } from '../state/store'
import { usePlayer } from '../state/player'
import { MenuButton, type MenuItemSpec } from './MenuButton'
import { Modal } from './Modal'
import { Icon, type IconName } from './Icon'
import { t } from '../lib/i18n'

export interface TrackMenuProps {
  track: Track
  className?: string
  icon?: IconName
  title?: string
  /** Track list this row belongs to, so "play" keeps the surrounding order. */
  context?: Track[]
  contextIndex?: number
}

export function TrackMenu({
  track,
  className,
  icon = 'more',
  title = t('Действия с треком'),
  context,
  contextIndex
}: TrackMenuProps): JSX.Element {
  const favorite = useIsFavorite(track.id)
  const inLibrary = useApp((state) => state.userTracks.some((item) => item.id === track.id))
  const playlists = useApp((state) => state.playlists)
  const live = useApp((state) => state.catalogIndex.get(track.id))
  const [playlistOpen, setPlaylistOpen] = useState(false)
  const [newName, setNewName] = useState('')

  const items = useMemo<MenuItemSpec[]>(() => {
    const list: MenuItemSpec[] = []
    const blocked = isExternalBlocked(live ?? track)
    const external = Boolean(track.external) || track.source === 'external'

    list.push(
      blocked
        ? {
            label: t('Открыть в YouTube Music'),
            icon: 'external',
            onSelect: () => openExternalTrack(track)
          }
        : {
            label: t('Воспроизвести'),
            icon: 'play',
            onSelect: () => {
              const player = usePlayer.getState()
              if (context && context.length > 0) player.playTracks(context, contextIndex ?? 0)
              else player.playTrack(track)
            }
          }
    )
    list.push({
      label: t('Играть следующим'),
      icon: 'next',
      disabled: blocked,
      hint: blocked ? t('недоступно') : undefined,
      onSelect: () => usePlayer.getState().addToQueue(track, 'next')
    })
    list.push({
      label: t('В очередь'),
      icon: 'queue',
      disabled: blocked,
      hint: blocked ? t('недоступно') : undefined,
      onSelect: () => usePlayer.getState().addToQueue(track, 'end')
    })

    if (external && !inLibrary) {
      list.push({
        label: t('Добавить в библиотеку'),
        icon: 'library',
        onSelect: () => void useApp.getState().addToLibrary(track)
      })
    }

    list.push({
      label: favorite ? t('Убрать из избранного') : t('В избранное'),
      icon: favorite ? 'heart-filled' : 'heart',
      separatorBefore: true,
      onSelect: () => void useApp.getState().toggleFavorite(track.id)
    })

    list.push({
      label: t('Добавить в плейлист…'),
      icon: 'plus',
      onSelect: () => setPlaylistOpen(true)
    })

    // An external track's identifier is a provider id, not an archive
    // identifier: it has no album page in this app, and no file to download.
    if (track.identifier && !external) {
      list.push({
        label: t('Перейти к альбому'),
        icon: 'disc',
        onSelect: () =>
          useApp.getState().setRoute({
            name: 'album',
            identifier: track.identifier as string,
            title: track.album ?? undefined
          })
      })
    }

    if (!external) {
      const canDownload = !track.offline && (Boolean(track.streamUrl) || Boolean(track.identifier))
      list.push({
        label: track.offline ? t('Уже доступно офлайн') : t('Скачать офлайн'),
        icon: 'download',
        disabled: !canDownload,
        separatorBefore: true,
        onSelect: () => void useApp.getState().startDownload(track)
      })
    }

    if (track.sourceUrl) {
      list.push({
        label: t('Открыть страницу записи'),
        icon: 'external',
        onSelect: () => void api.app.openExternal(track.sourceUrl as string)
      })
    }

    if (track.filePath) {
      list.push({
        label: t('Показать в папке'),
        icon: 'folder',
        onSelect: () => void api.local.reveal(track.filePath as string)
      })
    }

    if (track.source !== 'seed' || track.offline) {
      list.push({
        label: t('Удалить из библиотеки'),
        icon: 'trash',
        danger: true,
        separatorBefore: true,
        onSelect: () => void useApp.getState().removeTrack(track.id)
      })
    }

    return list
  }, [track, live, favorite, inLibrary, context, contextIndex])

  const addTo = async (playlistId: string): Promise<void> => {
    await useApp.getState().addTracksToPlaylist(playlistId, [track])
    useApp.getState().toast(t('Трек добавлен в плейлист'), 'success')
    setPlaylistOpen(false)
  }

  const createAndAdd = async (): Promise<void> => {
    const name = newName.trim()
    if (!name) return
    const playlist = await useApp.getState().createPlaylist(name, [track])
    if (playlist) useApp.getState().toast(t('Плейлист «{0}» создан', { 0: playlist.name }), 'success')
    setNewName('')
    setPlaylistOpen(false)
  }

  return (
    <>
      <MenuButton items={items} className={className ?? 'iconbtn iconbtn--sm'} icon={icon} title={title} />

      <Modal
        open={playlistOpen}
        title={t('Добавить в плейлист')}
        subtitle={`${track.artist} — ${track.title}`}
        onClose={() => setPlaylistOpen(false)}
        width={480}
      >
        {playlists.length === 0 ? (
          <p className="dialog__text">{t('Плейлистов пока нет — создайте первый ниже.')}</p>
        ) : (
          <ul className="source-list">
            {playlists.map((playlist) => (
              <li key={playlist.id} className="source-list__row">
                <div className="source-list__text">
                  <span className="source-list__title">
                    <Icon name="disc" size={14} /> {playlist.name}
                  </span>
                  <span className="source-list__meta">{t('{0} треков', { 0: playlist.trackIds.length })}</span>
                </div>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => void addTo(playlist.id)}>{t('Добавить')}</button>
              </li>
            ))}
          </ul>
        )}

        <div className="dialog__form">
          <label className="field__label" htmlFor="new-playlist-name">{t('Новый плейлист')}</label>
          <div className="dialog__row">
            <input
              id="new-playlist-name"
              className="input"
              spellCheck={false}
              placeholder={t('Название плейлиста')}
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') void createAndAdd()
              }}
            />
            <button
              type="button"
              className="btn btn--primary"
              disabled={!newName.trim()}
              onClick={() => void createAndAdd()}
            >
              <Icon name="plus" size={16} />
              {t('Создать')}</button>
          </div>
        </div>
      </Modal>
    </>
  )
}
