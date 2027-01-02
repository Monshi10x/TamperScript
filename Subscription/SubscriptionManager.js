/**
 * Cards that take data from each other. DATA_FOR_SUBSCRIBERS.data is a list of entries, and the same thing always has the same name in them. Areas are in m², the rest in mm:
 *   QWHD = a size and how many of it, for every copy     matrixSizes, matrixQtys = the same as it's split into sheets, and how many of each
 *   paintedArea = to paint, for every copy together      coating = its pieces for the powdercoater (Powdercoat.charge)
 *   shapeAreas, pathLength = a shape's area and the length round it, for one of QWHD's qty     nest, cutData, pathQty, overallSize = an SVG's shapes, and what there is to cut
 *   totalLength, returnDepth = a coil's                  finalRollSize = what's used off a roll
 *   material, thickness, sheetMaterial, partName = what it's made of         qty, wattage, voltage = LEDs
 *   productionTimeMins, productionLabel, productionPartDescription = work that isn't on the quote yet
 * A class says which it has in GIVES, and which it can use in NEEDS (any one of them will do). Keep them right: what can be joined goes by them.
 */
class SubscriptionManager {
      /** @type {string[]} none = nothing can take data from it */
      static GIVES = [];
      /** @type {string[]|null} null = it can be joined to anything (an install, for its sizes) */
      static NEEDS = null;
      /** @param {Function} giver @param {Function} taker classes */
      static canUse(giver, taker) {return giver.GIVES.length > 0 && (!taker.NEEDS || taker.NEEDS.some(name => giver.GIVES.includes(name)));}

      UPDATES_PAUSED = false;

      ///Subscribers
      #subscribers = [];
      get subscribers() {return this.#subscribers;}

      DATA_FOR_SUBSCRIBERS = {
            parent: null,
            data: null
      };

      ///Subscription
      #subscriptions = [];
      get subscriptions() {return this.#subscriptions;};
      SUBSCRIPTION_DATA = [];
      /*overrideable*/get Type() {return "SubscriptionManager";}
      /*overrideable*/UpdateFromFields() { }


      ///Subscriptions

      SubscribeTo(parent) {
            console.table("%cSUBSCRIPTION MANAGER.JS", "background-color:" + COLOUR.Orange + ";color:white;font-weight:bold;", this.constructor.name, " issues Subscription request to ", parent.constructor.name + "(" + parent.ID + ")");

            //going round in a circle, each would update the next for ever
            if(this.wouldLoop(parent)) return Toast.error("These can't be joined, because they'd take their sizes from each other in a circle.", 5000);

            //without a word, because menus saved before these had no dot can still have such a join. It never did anything
            if(parent.constructor.GIVES.length === 0) return;

            if(!this.isSubscribedTo(parent)) this.#subscriptions.push(parent);

            if(!parent.AddSubscriber) return new Error("parent does not contain AddSubscriber method");
            //twice would leave one behind when they're separated
            if(!parent.subscribers.includes(this)) parent.AddSubscriber(this);
            //parent.PushToSubscribers();
            parent.PushToSubscriber(this);
            if(!this.UPDATES_PAUSED) this.UpdateFromFields();

      }

      isSubscribedTo(parent) {
            if(this.subscriptions.includes(parent)) return true;
            return false;
      }

      /** @returns {boolean} whether parent is this one, or already takes its data from it, directly or through others */
      wouldLoop(parent) {
            return parent === this || (parent.subscriptions || []).some(grandparent => this.wouldLoop(grandparent));
      }

      ReceiveSubscriptionData(data) {
            if(data.parent == null) return;

            console.table("%cSUBSCRIPTION MANAGER.JS", "background-color:" + COLOUR.Orange + ";color:white;font-weight:bold;", this.constructor.name, " has recieved data", data);

            //:Only update subscriptions for relevant parent so that others are not erased

            let dataIsNew = true;

            for(let i = 0; i < this.SUBSCRIPTION_DATA.length; i++) {
                  if(data.parent == this.SUBSCRIPTION_DATA[i].parent) {
                        dataIsNew = false;

                        this.SUBSCRIPTION_DATA[i] = data;
                        break;
                  }
            }

            if(dataIsNew) {
                  this.SUBSCRIPTION_DATA.push(data);
            }

            //:Add Parent to subscriptions if is new

            let dataFromNewParent = true;
            for(let i = 0; i < this.#subscriptions.length; i++) {
                  if(this.#subscriptions[i].ID == data.parent.ID) {
                        dataFromNewParent = false;
                        this.#subscriptions[i] = data.parent;
                        break;
                  }
            }
            if(dataFromNewParent) this.#subscriptions.push(data.parent);

            if(!this.UPDATES_PAUSED) this.UpdateFromFields();
      }

      UnSubscribeFrom(parent) {
            console.table("%cSUBSCRIPTION MANAGER.JS", "background-color:" + COLOUR.Orange + ";color:white;font-weight:bold;", this.constructor.name, " issues UnSubscribe request to ", parent.constructor.name + "(" + parent.ID + ")");

            //:Remove Parent data from my subscriptions
            for(let i = 0; i < this.SUBSCRIPTION_DATA.length; i++) {
                  if(this.SUBSCRIPTION_DATA[i].parent == parent) {
                        this.SUBSCRIPTION_DATA.splice(i, 1);
                        break;
                  }
            }

            //:Parent<->Me remove each other
            for(let i = 0; i < this.#subscriptions.length; i++) {
                  if(this.#subscriptions[i].ID == parent.ID) {
                        this.#subscriptions[i].RemoveSubscriber(this);//parent remove me
                        this.#subscriptions.splice(i, 1);//I remove parent
                  }
            }

            if(parent.UpdateFromFields && !parent?.UPDATES_PAUSED) parent.UpdateFromFields();
            if(!this.UPDATES_PAUSED) this.UpdateFromFields();
      }

      ///Subscribers

      AddSubscriber(subscriber) {
            console.table("%cSUBSCRIPTION MANAGER.JS", "background-color:" + COLOUR.Orange + ";color:white;font-weight:bold;", this.constructor.name, " adds Subscriber ", subscriber.constructor.name + "(" + subscriber.ID + ")");
            this.#subscribers.push(subscriber);
      }

      PushToSubscribers() {
            if(this.DATA_FOR_SUBSCRIBERS.parent == null & this.DATA_FOR_SUBSCRIBERS.data == null) return console.table("%cSUBSCRIPTION MANAGER.JS", "background-color:" + COLOUR.Orange + ";color:white;font-weight:bold;", this.constructor.name, " attempts sends blank data, aborted");
            console.table("%cSUBSCRIPTION MANAGER.JS", "background-color:" + COLOUR.Orange + ";color:white;font-weight:bold;", this.constructor.name, " sends data to x" + this.#subscribers.length + " Subscribers, data: ", this.DATA_FOR_SUBSCRIBERS);
            for(let i = 0; i < this.#subscribers.length; i++) {
                  this.#subscribers[i].ReceiveSubscriptionData(this.DATA_FOR_SUBSCRIBERS);
            }
      }

      PushToSubscriber(subscriber) {
            if(this.DATA_FOR_SUBSCRIBERS.parent == null & this.DATA_FOR_SUBSCRIBERS.data == null)
                  return console.table("%cSUBSCRIPTION MANAGER.JS", "background-color:" + COLOUR.Orange + ";color:white;font-weight:bold;", this.constructor.name, " attempts sends blank data to " + subscriber.constructor.name + "(" + subscriber.ID + ")" + ", process aborted");
            console.table("%cSUBSCRIPTION MANAGER.JS", "background-color:" + COLOUR.Orange + ";color:white;font-weight:bold;", this.constructor.name, " sends data to " + subscriber.constructor.name + "(" + subscriber.ID + ")" + " Subscriber, data: ", this.DATA_FOR_SUBSCRIBERS);

            subscriber.ReceiveSubscriptionData(this.DATA_FOR_SUBSCRIBERS);
      }

      RemoveSubscriber(subscriber) {
            console.table("%cSUBSCRIPTION MANAGER.JS", "background-color:" + COLOUR.Orange + ";color:white;font-weight:bold;", this.constructor.name, " removes Subscriber ", subscriber.constructor.name + "(" + subscriber.ID + ")");
            for(let i = 0; i < this.#subscribers.length; i++) {
                  if(this.#subscribers[i] == subscriber) {
                        this.#subscribers.splice(i, 1);//I remove subscriber
                        break;
                  }
            }
      }

      ///Delete all subscriptions, parent<->me and me<->subscribers

      Delete() {
            console.table("%cSUBSCRIPTION MANAGER.JS", "background-color:" + COLOUR.Orange + ";color:white;font-weight:bold;", "Delete called SubscriptionManager", this.subscriptions.length);

            //subscribers remove me, and I remove them
            while(this.subscribers.length > 0) {
                  this.subscribers[0].UnSubscribeFrom(this);
            }

            //I remove my subscriptions, and parents remove me
            while(this.subscriptions.length > 0) {
                  this.UnSubscribeFrom(this.subscriptions[0]);
            }
      }
}