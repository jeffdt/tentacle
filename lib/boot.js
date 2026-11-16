(function () {
  'use strict';

  for (const def of Object.values(Tentacle.surfaces)) {
    Tentacle.install(def);
  }
})();
