import { container, createPdaContainer } from "../../systems/htmlElements";
import { Logger } from "../../systems/Logger";
import { ECG_STATE, ELEMENT_CLASS } from "../../systems/ui/uiConstants";
import { CONTROL_TYPES } from "../utils/constants";
import { addElementClass, removeElementClass } from "../utils/htmlHelper";
import { PdaHint } from "./PdaHint";
import { PdaMenu } from "./PdaMenu";
import { Files } from "./tabs/Files";
import { Inventory } from "./tabs/Inventory";
import { Maps } from "./tabs/Maps";

const DEBUG = true;
const TABS = {
    MAP: 'MAP',
    INVENTORY: 'INVENTORY',
    FIELS: 'FILES'
}

class Pda {

    _theme;
    _pdaContainer;
    _visible = false;
    onVisibleChanged = [];
    onInventoryItemChanged = [];

    _pdaMenu;
    _inventory;
    _maps;
    _files;
    _hints;

    _xboxControllerConnected;

    #logger = new Logger(DEBUG, 'Pda');

    _stats;

    constructor(specs) {

        const { theme = 'default-theme' } = specs;
        const { pdaContainer } = createPdaContainer(theme);
        this._pdaContainer = pdaContainer;

        this._pdaMenu = new PdaMenu({ attachTo: this });
        this._inventory = new Inventory({ attachTo: this });        
        this._maps = new Maps({ attachTo: this });        
        this._files = new Files({ attachTo: this });
        this._hints = new PdaHint({ attachTo: this });
                
        this._owner = specs.owner;

        this.bindHealthChangeEvents();

    }

    async init() {

        await Promise.all([
            this._inventory.init(),
            this._files.init(),
            this._hints.init()
        ]);
        this._pdaContainer.appendChild(this._pdaMenu.menu);
        this._pdaContainer.appendChild(this._inventory._html.inventoryContainer);
        this._pdaContainer.appendChild(this._inventory._html.itemViewerPanel);
        this._pdaContainer.appendChild(this._maps._html.mapsContainer);
        this._pdaContainer.appendChild(this._files._html.filesContainer);
        this._pdaContainer.appendChild(this._hints.hintPanel);

        // initialize inventory as default panel
        this._pdaMenu.currentIndex = 1;

        this.addPdaToContainer();

    }

    get stats() {

        return this._stats;

    }

    set stats(val) {

        this._stats = val;
        this._inventory.setStats();

    }

    get visible() {

        return this._visible;

    }

    set visible(val) {

        this._visible = val;

        if (val) {

            if (!this._pdaContainer.parentNode) {

                this.addPdaToContainer();

            }

            this.resetInventory();
            this.resetFiles();
            this.showElement(this._pdaContainer, true);

        } else {
            
            if (this._inventory.itemViewerEnabled) {

                this._inventory.stopItemViewer();

            }
            this.showElement(this._pdaContainer, false);

        }

        for (let i = 0, il = this.onVisibleChanged.length; i < il; i++) {

            const callback = this.onVisibleChanged[i];
            if (typeof callback === 'function') {
                callback(val);
            }

        }

    }

    get currentTab() {

        let current;
        switch (this._pdaMenu.currentIndex) {

            case 0:
                current = TABS.MAP;
                break;
            case 1:
                current = TABS.INVENTORY;
                break;
            case 2:
                current = TABS.FIELS;
                break;

        }

        return current;

    }

    bindHealthChangeEvents() {

        const cautionBottom = 25;
        const cautionTop = 70;

        this._owner.health.onHealthChangeEvents.push((health) => {

            if (health.currentLife < cautionTop && health.currentLife >= cautionBottom) {

                this._inventory.ecg.switchState(ECG_STATE.CAUTION);

            } else if (health.currentLife < cautionBottom) {

                this._inventory.ecg.switchState(ECG_STATE.DANGER);

            } else {

                this._inventory.ecg.switchState(ECG_STATE.FINE);

            }

        });
    }

    addPdaToContainer() {

        // Append the pda container to the main container
        container.appendChild(this._pdaContainer);

    }

    removePdaFromContainer() {

        // Remove the pda container from the main container
        if (this._pdaContainer.parentNode) {

            this._pdaContainer.parentNode.removeChild(this._pdaContainer);

        }

    }

    hideAllPanels() {

        this.showElement(this._inventory._html.inventoryContainer, false);
        this.showElement(this._files._html.filesContainer, false);
        this.showElement(this._maps._html.mapsContainer, false);

        this.resetInventory();
        this.resetFiles();

    }

    showPanel(panelIdx) {

        switch(panelIdx) {

            case 0:
                this.showElement(this._maps._html.mapsContainer, true);
                this._hints.applyHintMapsBase();
                break;
            case 1:
                this.showElement(this._inventory._html.inventoryContainer, true);
                this._hints.applyHintInventoryBase();
                break;
            case 2:
                this.showElement(this._files._html.filesContainer, true);
                this._hints.applyHintFilessBase();
                break;

        }

    }

    // control events start
    btnUp(val) {

        if (val) {

            if (this.currentTab === TABS.INVENTORY) {

                if (this._inventory.operateMenuReady) {

                    this._inventory.operateMenuUp();

                } else if (this._inventory.shiftMenuReady) {

                    this._inventory.shiftMenuUp();

                } else if (this._inventory.shiftReady) {

                    this._inventory.shiftUp();

                } else if (this._inventory.selectReady) {

                    this._inventory.selectUp();

                } else if (!this._inventory.itemViewerEnabled) {

                    this._inventory.focusUp();

                }

            }

            if (this.currentTab === TABS.FIELS) {

                this._files.filesNavIndex --;
                this._files.currentFileIndex --;

            }

        }

        if (this._inventory.itemViewerEnabled) {

            this._inventory.itemRotateXClockwise = val;

        }

    }

    btnDown(val) {

        if (val) {

            if (this.currentTab === TABS.INVENTORY) {

                if (this._inventory.operateMenuReady) {

                    this._inventory.operateMenuDown();

                } else if (this._inventory.shiftMenuReady) {

                    this._inventory.shiftMenuDown();

                } else if (this._inventory.shiftReady) {

                    this._inventory.shiftDown();

                } else if (this._inventory.selectReady) {

                    this._inventory.selectDown();

                } else if (!this._inventory.itemViewerEnabled) {

                    this._inventory.focusDown();

                }

            }

            if (this.currentTab === TABS.FIELS) {

                this._files.filesNavIndex ++;
                this._files.currentFileIndex ++;

            }

        }

        if (this._inventory.itemViewerEnabled) {

            this._inventory.itemRotateXCounterClockwise = val;

        }

    }

    btnLeft(val) {

        if (val) {

            if (this.currentTab === TABS.INVENTORY) {

                if (this._inventory.operateMenuReady || this._inventory.shiftMenuReady) return;

                if (this._inventory.shiftReady) {

                    this._inventory.shiftLeft();

                }  else if (this._inventory.selectReady) {

                    this._inventory.selectLeft();

                } else if (!this._inventory.itemViewerEnabled) {

                    this._inventory.focusLeft();

                }

            }

            if (this.currentTab === TABS.FIELS) {

                this._files.currentPageIndex --;

            }

        }

        if (this._inventory.itemViewerEnabled) {

            this._inventory.itemRotateYClockwise = val;

        }

    }

    btnRight(val) {

        if (val) {

            if (this.currentTab === TABS.INVENTORY) {

                if (this._inventory.operateMenuReady || this._inventory.shiftMenuReady) return;

                if (this._inventory.shiftReady) {

                    this._inventory.shiftRight();

                } else if (this._inventory.selectReady) {

                    this._inventory.selectRight();

                } else if (!this._inventory.itemViewerEnabled) {

                    this._inventory.focusRight();                    

                }

            }

            if (this.currentTab === TABS.FIELS) {

                this._files.currentPageIndex ++;

            }

        }

        if (this._inventory.itemViewerEnabled) {

            this._inventory.itemRotateYCounterClockwise = val;

        }

    }

    lstickUp(val) {

        if (this._inventory.itemViewerEnabled) {

            this._inventory.itemRotateXClockwise = val;

        }

    }

    lstickDown(val) {

        if (this._inventory.itemViewerEnabled) {

            this._inventory.itemRotateXCounterClockwise = val;

        }

    }

    lstickLeft(val) {

        if (this._inventory.itemViewerEnabled) {

            this._inventory.itemRotateYClockwise = val;

        }

    }

    lstickRight(val) {

        if (this._inventory.itemViewerEnabled) {

            this._inventory.itemRotateYCounterClockwise = val;

        }

    }

    rstickUp(val) {

        if (this._inventory.itemViewerEnabled) {

            this._inventory.itemZoomIn = val;

        }

    }

    rstickDown(val) {

        if (this._inventory.itemViewerEnabled) {

            this._inventory.itemZoomOut = val;

        }

    }

    rstickLeft(val) {

        this.#logger.func = this.rstickLeft.name;
        this.#logger.log(`right stick left: ${val}`);

    }

    rstickRight(val) {

        this.#logger.func = this.rstickRight.name;
        this.#logger.log(`right stick right: ${val}`);

    }

    btnA(val) {

        if (val) {

            if (this.currentTab === TABS.INVENTORY) {

                if (!this._inventory.shiftReady && !this._inventory.itemViewerEnabled) {

                    if (this._inventory.operateMenuReady || this._inventory.selectReady) {

                        this._inventory.processItemOperation();

                    } else {

                        this._inventory.operateMenuReady = true;

                    }

                } else {

                    if (this._inventory.shiftMenuReady) {

                        this._inventory.processItemOperation();

                    }

                }

            }

        }

    }

    btnB(val) {

        if (val) {

            if (this.currentTab === TABS.INVENTORY) {

                if (this._inventory.operateMenuReady) {

                    this._inventory.operateMenuReady = false;

                } else if (this._inventory.shiftMenuReady) {

                    this._inventory.shiftMenuReady = false;

                } else if (this._inventory.shiftReady) {

                    this._inventory.resetShiftState();

                } else if (this._inventory.selectReady) {

                    this._inventory.selectReady = false;

                } else if (this._inventory.itemViewerEnabled) {

                    this._inventory.itemViewerEnabled = false;

                }

            }

        }

    }

    btnLB(val) {

        if (val) {

            if (!this._inventory.itemViewerEnabled) {

                this._pdaMenu.shiftLeft();

            }

        }

        if (this._inventory.itemViewerEnabled) {

            this._inventory.itemZoomOut = val;

        }

    }

    btnRB(val) {

        if (val) {

            if (!this._inventory.itemViewerEnabled) {

                this._pdaMenu.shiftRight();

            }

        }

        if (this._inventory.itemViewerEnabled) {

            this._inventory.itemZoomIn = val;

        }

    }

    btnX(val) {

        if (val) {

            if (this.currentTab === TABS.INVENTORY) {

                if (!this._inventory.operateMenuReady && !this._inventory.shiftMenuReady && !this._inventory.selectReady &&
                    !this._inventory.itemViewerEnabled
                ) {

                    this._inventory.shiftReady = !this._inventory.shiftReady;

                }

                if (this._inventory.itemViewerEnabled) {

                    this._inventory.resetItemViewerState();

                }

            }            

        }

    }

    btnLT(val) {

        if (val) {

            if (this.currentTab === TABS.FIELS) {

                this._files.categoryTabIndex --;
                this._files.currentCategoryIndex --;
                this.#logger.log(`currentCategoryIndex: ${this._files.currentCategoryIndex}`);

            }

        }

    }

    btnRT(val) {

        if (val) {

            if (this.currentTab === TABS.FIELS) {

                this._files.categoryTabIndex ++;
                this._files.currentCategoryIndex ++;
                this.#logger.log(`currentCategoryIndex: ${this._files.currentCategoryIndex}`);

            }

        }

    }

    lclickUp(val) {

        if (!this.visible) return;

        if (this._inventory.itemViewerEnabled) {

            this._inventory.itemRotateXClockwise = val;

        }

    }

    lclickDown(val) {

        if (!this.visible) return;

        if (this._inventory.itemViewerEnabled) {

            this._inventory.itemRotateXCounterClockwise = val;

        }

    }

    lclickLeft(val) {

        if (!this.visible) return;

        if (this._inventory.itemViewerEnabled) {

            this._inventory.itemRotateYClockwise = val;

        }

    }

    lclickRight(val) {

        if (!this.visible) return;

        if (this._inventory.itemViewerEnabled) {

            this._inventory.itemRotateYCounterClockwise = val;

        }

    }

    lbtn(val) {

        if (!this.visible) return;

        if (this._inventory.itemViewerEnabled) {

            this._inventory.useMouse = val;

        }

    }

    scrollUp(val) {

        if (!this.visible) return;

        if (this._inventory.itemViewerEnabled) {

            this._inventory.itemZoomIn = val;

        }

    }

    scrollDown(val) {

        if (!this.visible) return;

        if (this._inventory.itemViewerEnabled) {

            this._inventory.itemZoomOut = val;

        }

    }

    xboxControllerConnected(val) {

        if (val && !this._xboxControllerConnected) {

            this._pdaMenu.switchControlType(CONTROL_TYPES.XBOX);
            this._hints.switchControlType(CONTROL_TYPES.XBOX);
            this._files.switchControlType(CONTROL_TYPES.XBOX);
            this._xboxControllerConnected = true;

        } else if (!val && this._xboxControllerConnected) {

            this._pdaMenu.switchControlType(CONTROL_TYPES.KEYBOARD);
            this._hints.switchControlType(CONTROL_TYPES.KEYBOARD);
            this._files.switchControlType(CONTROL_TYPES.KEYBOARD);
            this._xboxControllerConnected = false;

        }

    }
    // control events end

    // inventory
    get inventory() {

        return this._inventory;

    }

    resetInventory() {

        const inventory = this._inventory;

        this._inventory.focusedIndex = 0;
        if (inventory.operateMenuReady) inventory.operateMenuReady = false;        
        if (inventory.shiftReady) inventory.resetShift();
        if (inventory.selectReady) inventory.selectReady = false;
        if (inventory.itemViewerEnabled) inventory.itemViewerEnabled = false;

    }

    changeFirearm(weapon) {

        this._inventory.equipFirearm(weapon);

    }

    changeMelee(weapon) {

        this._inventory.equipMelee(weapon);

    }

    unequipWeaponItem(item) {

        item.equipInfo.classList.add(ELEMENT_CLASS.HIDE);
        item.isArmed = false;

    }

    findInventoryItems(predication) {

        return this._inventory.findItems(predication);

    }

    updateInventoryItems() {

        for (let i = 0, il = this._inventory.items.length; i < il; i++) {

            const item = this._inventory.items[i];
            item.currentRoom = this._owner.currentRoom;

        }

    }

    updateInventoryWeapon(weapon) {

        this.#logger.func = this.updateInventoryWeapon.name;

        const filter = this._inventory.findItems(i => i.weaponType === weapon.weaponType);
        if (filter.length > 0) {

            const weaponItem = filter[0];
            weaponItem.ammo.updateAmmoProperties(weapon.ammo);
            weaponItem.updateCountInfo(weapon);
            this.#logger.log(`weapon item: ${weaponItem.name}, count: ${weaponItem.ammo.count}`);

        } else {

            this.#logger.log(`there is no item bound to weapon: ${weapon.name}`);

        }

    }

    addInventoryItem(item) {

        const result = this._inventory.add(item);
        if (result) {

            this.doInventoryItemChangedEvents(item);

        }

        return result;

    }

    removeInventoryItem(item) {

        const result = this._inventory.remove(item);
        if (result) {

            this.doInventoryItemChangedEvents(item);

        }

        return result;

    }

    doInventoryItemChangedEvents(item) {

        for (let i = 0, il = this.onInventoryItemChanged.length; i < il; i++) {

            const callback = this.onInventoryItemChanged[i];
            if (typeof callback === 'function') {

                callback(item);

            }

        }

    }

    // files
    resetFiles() {

        this._files.categoryTabIndex = 0;
        this._files.currentCategoryIndex = 0;

    }

    showElement(element, show) {

        if (show) {

            removeElementClass(element, ELEMENT_CLASS.HIDDEN);
            addElementClass(element, ELEMENT_CLASS.VISIBLE);

        } else {

            removeElementClass(element, ELEMENT_CLASS.VISIBLE);
            addElementClass(element, ELEMENT_CLASS.HIDDEN);

        }

    }

}

export { Pda };