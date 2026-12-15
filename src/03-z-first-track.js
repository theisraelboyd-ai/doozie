// Build the first track once every theme kit (03-*-kit-*.js) has loaded.
buildTrack(settings.track !== 'random' && TRACKS.some(t => t.id === settings.track) ? settings.track : TRACKS[0].id);
