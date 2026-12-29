# Builds the site and publishes it to the hitvaadut repository. Run from this folder.
set -e; node tools/build.mjs; O=../sites/out/hitvaadut; rm -rf "$O"; mkdir -p "$O/source"
cp -r dist/. "$O/"; cp README.md "$O/"; touch "$O/.nojekyll"; cp -r android .github "$O/"
cp -r public tests tools firestore.rules firestore.indexes.json firebase.json package.json package-lock.json .gitignore "$O/source/" 
cd ../sites && bash publish.sh hitvaadut
