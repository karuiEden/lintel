// SPDX-License-Identifier: GPL-2.0-or-later
// Verify that Lintel's popup menus follow the system color scheme live.

import Gio from 'gi://Gio';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as Scripting from 'resource:///org/gnome/shell/ui/scripting.js';

export var METRICS = {};

function findActor(root, predicate) {
    if (predicate(root))
        return root;
    for (const child of root.get_children()) {
        const found = findActor(child, predicate);
        if (found)
            return found;
    }
    return null;
}

export async function run() {
    for (let attempt = 0; attempt < 20; attempt++) {
        if (Main.panel.statusArea['lintel-system-menu'])
            break;
        await Scripting.sleep(200);
    }

    const desktop = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
    for (const [scheme, dark] of [['prefer-dark', true], ['default', false],
        ['prefer-dark', true]]) {
        desktop.set_string('color-scheme', scheme);
        await Scripting.sleep(400);
        for (const role of ['lintel-system-menu', 'lintel-wifi', 'lintel-battery']) {
            const menu = Main.panel.statusArea[role]?.menu;
            if (!menu)
                throw new Error(`Missing menu ${role}`);
            menu.open();
            await Scripting.sleep(100);
            const color = menu.box.get_theme_node().get_background_color();
            const text = menu.box.get_theme_node().get_foreground_color();
            if (dark ? color.red > 100 || text.red < 160 :
                color.red < 160 || text.red > 100) {
                throw new Error(`${role} does not match ${scheme}: ` +
                    `background=${color.red} text=${text.red}`);
            }
            const item = findActor(menu.box, actor =>
                actor.has_style_class_name?.('popup-menu-item') &&
                actor.reactive && actor.visible);
            if (item) {
                const foreground = item.get_theme_node().get_foreground_color();
                if (dark ? foreground.red < 160 : foreground.red > 100)
                    throw new Error(`${role} item text does not match ${scheme}`);
            }
            menu.close();
        }
    }

    Main.extensionManager.disableExtension('lintel@topbar');
    await Scripting.sleep(300);
    if (Main.layoutManager.uiGroup.has_style_class_name('lintel-dark-popups'))
        throw new Error('Dark popup class remained after disable');
}
