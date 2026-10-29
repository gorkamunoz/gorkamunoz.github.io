# new_web

Redesign of the site. Same content sources as the live site, new presentation.

## Run it

    cd new_web
    bundle exec jekyll serve --port 4001

Then open http://localhost:4001. The live site can keep running on 4000 at the
same time, so you can compare side by side.

## What is shared with the live site and what is new

Shared (copied verbatim, same format, safe to keep in sync):

    _bibliography/papers.bib      publications, still rendered by jekyll-scholar
    _news/*.md                    news entries
    _data/research_areas.yml      the research boxes
    _data/coauthors.yml           co-author links

New (this is the redesign):

    _layouts/                     default, about, page, post, bib
    _includes/                    head, header, footer, and the three sections
    assets/css/main.scss          the whole stylesheet, no Bootstrap
    assets/js/site.js             scroll reveals, sticky header, theme toggle

## assets/

`assets/img/` and `assets/pdf/` are NOT duplicated here. Copy them once:

    cp -r ../assets/img ../assets/pdf assets/

## Scroll reveals

Any element with `class="reveal"` starts faded and shifted down, and animates in
when it enters the viewport (IntersectionObserver, in `assets/js/site.js`).
Put `data-stagger="120"` on a container to delay its children by 120ms each.

Nothing depends on JavaScript to be readable: if JS never runs, the `no-js`
class stays on `<html>` and everything is visible. `prefers-reduced-motion` also
disables the animations.

## Deploying

Not wired to the deploy workflow. When you are happy with it, the switch is to
move these files up into the repo root (or point `bin/deploy` at this folder).
