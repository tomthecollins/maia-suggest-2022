class Client {
  constructor(){
    this.sketch = new p5(
      this.load_sketch.bind(this), "seq"
    )
  }
  
  
  load_sketch(p){
    console.log("this:", this)
    const prm = {
      "printConsoleLogs": false,
      "path": {
        "img": "https://cdn.glitch.global/39d81bd5-5963-4dd0-84ba-a564ebe248ad/",
        "instr": ""
      },
      "canvas": {
        "width": 600,
        "height": 400
      },
      "gran": { "value": "1/4" },
      "range": [36, 43],
      "grid": {
        "x": 10,
        "y": 10,
        "width": 600 - 20,
        "height": 300 - 20,
        "inner": {
          "nosRow": 8,
          "nosCol": 32,
          "oblongImgName": [
            "obBgn.png", "obMid.png", "obEnd.png"
          ],
          "oblongImg": [],
          "backImgName": [
            "midi_drop_msg.png", "logo_maia.png"
          ],
          "backImg": []
        },
        "param": {
          "pcs": [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
        }
      }
    }
    prm.canvas.width = document.getElementById('visWindow').clientWidth
    // prm.canvas.height = document.getElementById('visWindow').clientHeight
    prm.grid.width = prm.canvas.width - 20
    // prm.grid.height = prm.canvas.height - 20
    let grid, graphicsBuffer, canvas
    // Note editor and fields
    let ne, currOb, currNote
    
    Tone.Transport.bpm.value = 95
    Tone.Transport.loop = true
    Tone.Transport.loopEnd = "2m"
    
    
    p.preload = function(){
      // Back images
      prm.grid.inner.backImgName.forEach(function(nam, idx){
        prm.grid.inner.backImg[idx] = p.loadImage(prm.path.img + nam)
      })
      
      // Oblong images
      prm.grid.inner.oblongImgName.forEach(function(nam, idx){
        prm.grid.inner.oblongImg[idx] = p.loadImage(prm.path.img + nam)
      })
    }
    
    
    p.setup = function(){
      canvas = p.createCanvas(prm.canvas.width, prm.canvas.height)
      p.background(230, 230, 230)
      
      grid = new mg.Grid(prm)
      grid.draw()
      p.filter(p.GRAY)
      save_to_graphics_buffer()
      
      // Note editor
      ne = new NoteEditor()
      // ne.draw()
    }
    
    
    function save_to_graphics_buffer(){
      // Save to a graphics buffer for ease of use with playback.
      graphicsBuffer = p.createGraphics(p.width, p.height)
      graphicsBuffer.copy(
        // source
        canvas,
        // source x, y, w, h
        0, 0, p.width, p.height,
        // destination x, y, w, h
        0, 0, graphicsBuffer.width, graphicsBuffer.height
      )
    }
    
    
    p.touchStarted = function(){
      if (Tone.context.state !== "running"){
        Tone.start()
      }
      if (p.mouseX < 0 || p.mouseX > p.width || p.mouseY < 0 || p.mouseY > p.height){
        return
      }
      if (ne.state === "hidden"){
        const ob = grid.inner.oblongs.find(o => o.touch_check())
        if (ob){
          currOb = ob
          currNote = compObj.notes.find(n => n.id === currOb.idNote)
          // console.log("currNote.id:", currNote.id)
          // console.log("currNote.gp.param:", currNote.gp.param)
          ne.state = "visible"
          ne.draw()
        }
      }
      else if (ne.state === "visible"){
        if (!ne.touch_check()){
          ne.state = "hidden"
          ne.draw()
        }
      }
      
    }
    
    
    p.keyPressed = function(){
      if (p.key === "p"){
        playback()
      }
    }
    
    
    function playback(){
      if (Tone.Transport.state === "started"){
        Tone.Transport.stop()
        // Quickly fade-out any playing sounds...
        compObj.notes.forEach(function(n){
          if (n.gp && n.gp.player.state === "started"){
            n.gp.gainNode.gain.rampTo(0, 0.5)
            n.gp.player.stop("+0.5")
          }
        })
        
        return
      }
      
      Tone.Transport.cancel()
      compObj.notes.forEach(function(n){
        if (n.gp){
          const fadeIn = n.gp.param.fadeIn
          const fadeOut = n.gp.param.fadeOut
          // Fade-in and start the sound.
          const onSec = Tone.Transport.toSeconds("0:0:" + 4*n.ontime)
          Tone.Transport.schedule(function(time){
            // Fade-in.
            n.gp.gainNode.gain.rampTo(1, fadeIn)
            // Start sound.
            n.gp.player.start(
              Tone.now(), n.gp.param.startOffset
            )
          }, onSec)
          
          // Fade-out and stop the sound.
          let offSec = Tone.Transport.toSeconds("0:0:" + 4*(n.ontime + n.duration))
          const loopEndSec = Tone.Transport.toSeconds(Tone.Transport.loopEnd)
          if (offSec >= loopEndSec){
            console.log("Sound ends at or after loopEnd!")
            offSec = loopEndSec - 0.01
          }
          Tone.Transport.schedule(function(time){
            // Fade-out.
            n.gp.gainNode.gain.rampTo(0, fadeOut)
            // Stop sound.
            n.gp.player.stop(Tone.now() + fadeOut)
          }, offSec)
        }
        
      })

      // Playhead
      // I think grid.inner.x and grid.inner.width
      // are the right properties for drawing this 
      // playhead, but the sync doesn't seem great...
      Tone.Transport.scheduleRepeat(function(){
        Tone.Draw.schedule(function(){
          render_graphics_buffer()
          if (Tone.Transport.progress >= 0 && Tone.Transport.progress < 1){
            
            p.stroke(30, 230, 60)
            const x = grid.inner.x + grid.inner.width*Tone.Transport.progress
            p.line(
              x, grid.y, x, grid.y + grid.height
            )
          }
          // else {
          //   Tone.Transport.stop()
          //   Tone.Transport.cancel()
          // }
        }, Tone.now())
      }, 0.1)
      Tone.Transport.seconds = 0
      Tone.Transport.start()
    }
    
    
    class NoteEditor {
      constructor(){
        this.x = prm.grid.x
        this.y = prm.grid.y
        this.w = prm.grid.width/2 - 2*prm.grid.x
        this.h = prm.grid.height - 2*prm.grid.y
        this.state = "visible"
        this.applyToAll = false
        this.fields = {}
        this.create_field("volume", propDefaults["volume"], 10, 10)
        this.create_field("fadeIn", propDefaults["fadeIn"], 10, 30)
        this.create_field("fadeOut", propDefaults["fadeOut"], 10, 50)
        this.create_field("startOffset", propDefaults["startOffset"], 10, 70)
        this.create_field("pan", propDefaults["pan"], 10, 90)
        this.create_field("detune", propDefaults["detune"], 10, 110)
        this.create_field("playbackRate", propDefaults["playbackRate"], 10, 130)
        this.create_field("applyToAll", {}, 10, 170)
        
        
      }
      
      
      create_field(name, obj, x, y){
        const self = this
        if (name === "applyToAll"){
          self.fields[name] = p.createCheckbox()
          self.fields[name].id("applyToAll")
          self.fields[name].position(self.x + x, self.y + y)
          self.fields[name].changed(function(){
            self.applyToAll = !self.applyToAll
          })
        }
        else {
          let prevValue = p.random(obj.values)
          if (currNote && currNote.gp && currNote.gp.param && currNote.gp.param[name] !== undefined){
            prevValue = currNote.gp.param[name]
          }
          self.fields[name] = p.createInput("" + prevValue)
          self.fields[name].position(self.x + x, self.y + y)
          self.fields[name].size("25")
          
          self.fields[name].input(function(){
            // Obtain current value from the field.
            const currVal = parseFloat(self.fields[name].value())
            console.log("currVal:", currVal)
            if (isNaN(currVal)){
              return
            }
            // Should this value be applied to all oblongs in the row?
            if (self.applyToAll){
              // Obtain relevant oblongs.
              compObj.notes.filter(function(n){
                return n.MNN === currNote.MNN
              })
              .forEach(function(n){
                if (n.gp && n.gp.param && n.gp.param[name] !== undefined){
                  // Store and apply current value.
                  n.gp.param[name] = currVal
                  if (obj["useSet"]){
                    const setObj = {}
                    setObj[name] = currVal
                    n.gp.player.set(setObj)
                  }
                  else if (name === "pan"){
                    n.gp.panner.set({ "pan": currVal })
                  }
                }
              })
            }
            else {
              // Apply only to this oblong.
              if (currNote && currNote.gp && currNote.gp.param && currNote.gp.param[name] !== undefined){
                // Store and apply current value.
                currNote.gp.param[name] = currVal
                if (obj["useSet"]){
                  const setObj = {}
                  setObj[name] = currVal
                  currNote.gp.player.set(setObj)
                }
                else if (name === "pan"){
                  currNote.gp.panner.set({ "pan": currVal })
                }
              }
            }
          })
        }
        self.fields[name].elt.style.display = "none"
      }
      
      
      set_field_value_from_comp_obj(name){
        const self = this
        if (currNote && currNote.gp && currNote.gp.param && currNote.gp.param[name] !== undefined){
          self.fields[name].value(currNote.gp.param[name])
        }
      }
      
      
      draw(){
        if (this.state === "visible"){
          p.fill(123, 32, 45)
          p.rect(this.x, this.y, this.w, this.h)
          p.textAlign(p.LEFT, p.BOTTOM)
          p.textSize(12)
          p.noStroke()
          p.fill(255)
          
          this.set_field_value_from_comp_obj("volume")
          this.fields.volume.elt.style.display = "block"
          p.text("Volume", this.x + 47, this.y + 27)
          
          this.set_field_value_from_comp_obj("fadeIn")
          this.fields.fadeIn.elt.style.display = "block"
          p.text("Fade in", this.x + 47, this.y + 47)
          
          this.set_field_value_from_comp_obj("fadeOut")
          this.fields.fadeOut.elt.style.display = "block"
          p.text("Fade out", this.x + 47, this.y + 67)
          
          this.set_field_value_from_comp_obj("startOffset")
          this.fields.startOffset.elt.style.display = "block"
          p.text("Start offset", this.x + 47, this.y + 87)
          
          this.set_field_value_from_comp_obj("pan")
          this.fields.pan.elt.style.display = "block"
          p.text("Pan", this.x + 47, this.y + 107)
          
          this.set_field_value_from_comp_obj("detune")
          this.fields.detune.elt.style.display = "block"
          p.text("Detune", this.x + 47, this.y + 127)
          
          this.set_field_value_from_comp_obj("playbackRate")
          this.fields.playbackRate.elt.style.display = "block"
          p.text("Playback rate", this.x + 47, this.y + 147)
          
          this.set_field_value_from_comp_obj("applyToAll")
          this.fields.applyToAll.elt.style.display = "block"
          p.text("Apply to all in row", this.x + 47, this.y + 187)
          
        }
        else if (this.state === "hidden"){
          this.fields.volume.elt.style.display = "none"
          this.fields.fadeIn.elt.style.display = "none"
          this.fields.fadeOut.elt.style.display = "none"
          this.fields.startOffset.elt.style.display = "none"
          this.fields.pan.elt.style.display = "none"
          this.fields.detune.elt.style.display = "none"
          this.fields.playbackRate.elt.style.display = "none"
          this.fields.applyToAll.elt.style.display = "none"
          grid.draw()
          p.filter(p.GRAY)
        }
      }
      
      
      touch_check(){
        return p.mouseX >= this.x &&
          p.mouseX <= this.x + this.w &&
          p.mouseY >= this.y &&
          p.mouseY <= this.y + this.h
      }
      
    }
    
    
    function render_graphics_buffer(){
      p.copy(graphicsBuffer, 0, 0, graphicsBuffer.width, graphicsBuffer.height, 0, 0, p.width, p.height)
    }
    
    
    // File upload utility
    document.getElementById("uploadDropZone")
    .addEventListener("change", function(e){
      // console.log("Upload drop zone changed!")
      const files = e.target.files
      // console.log("Object.keys(files):", Object.keys(files))
      Object.keys(files).forEach(function(key){
        parse_file(files[key])
      })
    })


    function parse_file(aFile){
      // Switch on the file type.
      console.log("Got into parse_file()!")
      console.log("aFile.type:", aFile.type)
      if (aFile.type === "audio/midi" || aFile.type === "audio/mid"){
        console.log("Attempt to upload MIDI file.")
        const reader = new FileReader()
        reader.onload = function(e){
          const midi = new Midi(e.target.result)
          console.log("midi.header:", midi.header)
          
          // Update Composition object.
          const pts = get_points(midi, 0)
          console.log("pts:", pts)
          compObj = get_comp_obj(pts)
          console.log("compObj:", compObj)
          
          // Update grid.
          grid.inner.oblongs = grid.comp_obj2oblongs(compObj)
          grid.draw()
          p.filter(p.GRAY)
          save_to_graphics_buffer()

        }
        reader.readAsArrayBuffer(aFile)
      }
    }
    
    
    
    var mg = (function () {
  'use strict';

  class Button {
    constructor(
      theLabelImg, theDisabled, theClicked, theX, theY, theWidth, theHeight
    ){
      // Workaround for JS context peculiarities.
      // var self = this;
      this.labelImg = theLabelImg;
      // this.label = theLabel
      this.disabled = theDisabled;
      this.clicked = theClicked;
      this.x = theX;
      this.y = theY;
      this.w = theWidth;
      this.h = theHeight;
      this.buttonStroke = p.color("#17baef");
      this.buttonFill = p.color("#074f66");
      // this.labelFill = p.color(225)
      this.buttonStrokeClicked = p.color("#eebf3f");
      this.buttonFillClicked = p.color("#eebf3f");
      // this.labelFillClicked = p.color(225)
      this.buttonStrokeDisabled = p.color("#999999");
      this.buttonFillDisabled = p.color("#cccccc");
      // this.labelFillDisabled = p.color(225)

      // Possible to return something.
      // return sth;
    }

    draw(newX){
      if (newX !== undefined){
        this.x = newX;
      }
      p.ellipseMode(p.CORNER);
      // p.rectMode(p.CORNER)
      if (this.disabled){
        p.stroke(this.buttonStrokeDisabled);
        p.fill(this.buttonFillDisabled);
      }
      else {
        if (this.clicked){
          p.stroke(this.buttonStrokeClicked);
          p.fill(this.buttonFillClicked);
        }
        else {
          p.stroke(this.buttonStroke);
          p.fill(this.buttonFill);
        }
      }
      p.ellipse(this.x, this.y, this.w, this.h);
      // p.rect(this.x, this.y, this.w, this.h)
      p.imageMode(p.CENTER);
      p.image(
        this.labelImg, this.x + this.w/2, this.y + this.h/2, 0.5*this.h,
        0.5*this.h
      );
    }

    onclick(){
      if (this.disabled){
        return
      }
      if (prm.printConsoleLogs) { console.log("Button \"" + this.label + "\" has been clicked!"); }
      this.toggle_clicked();
      this.draw();
    }

    set_image(anImg){
      this.labelImg = anImg;
    }

    toggle_clicked(){
      this.clicked = !this.clicked;
    }

    toggle_disabled(){
      this.disabled = !this.disabled;
    }

    touch_check(){
      if (
        p.mouseX > this.x && p.mouseX < this.x + this.w &&
        p.mouseY > this.y && p.mouseY < this.y + this.h
      ){
        // if (prm.printConsoleLogs) {
          console.log("GOT TO A TOUCH CHECK IN BUTTON!");
        // }
        this.onclick();
        return true
      }
      return false
    }

  }

  class Buttons {
    constructor(_buttonsStruct, _containerDimensions){
      this.buttonsStruct = _buttonsStruct;
      this.keys = Object.keys(this.buttonsStruct);
      this.x = _containerDimensions.x;
      this.y = _containerDimensions.y;
      this.w = _containerDimensions.width;
      this.h = _containerDimensions.height;
    }

    draw(){
      const self = this;
      self.keys.forEach(function(k, idx){
        self.buttonsStruct[k].draw(self.buttonsStruct[k].x);
      });
    }

    touch_check_helper(){
      let self = this;
      // Check general area.
      // Currently removed any possibility of select menus.
      if (
        p.mouseX < self.x || p.mouseX > self.x + self.w ||
        p.mouseY < self.y || p.mouseY > self.y + self.h
      ){
        return { "click": false, "index": -1 }
      }

      // Move on to checking individual buttons.
      let buttonClick = false;
      let bidx = 0;
      while (bidx < self.keys.length && !buttonClick){
        // console.log("GOT INSIDE WHILE!")
        buttonClick = self.buttonsStruct[self.keys[bidx]].touch_check();
        if (buttonClick){
          return { "click": true, "index": bidx }
        }
        bidx++;
      }
      return { "click": false, "index": -1 }
    }

  }

  class EditButtons extends Buttons {
    constructor(_buttonsStruct, _containerDimensions){
      super(_buttonsStruct, _containerDimensions);
      // Any extra properties/actions here, which could have been
      // passed into the constructor also...
      // this.subject = subject

    }

    touch_check(){
      const self = this;
      const helperResult = self.touch_check_helper();
      if (!helperResult.click) { return }
      const buttonClick = helperResult.click;
      const bidx = helperResult.index;

      // Must be a button click of an enabled button if we're going to do anything
      // else about it.
      if (!self.buttonsStruct[self.keys[bidx]].disabled){
        // Enforce inability to deselect a selected button.
        if (prm.grid.param.editMode == self.keys[bidx]){
          self.buttonsStruct[self.keys[bidx]].clicked = true;
          self.buttonsStruct[self.keys[bidx]].draw();
        }
        // Enforce mutual exclusivity of the clicked-ness of the edit buttons.
        prm.grid.param.prevEditMode = prm.grid.param.editMode;
        prm.grid.param.editMode = self.keys[bidx];
        // console.log("prm.grid.param.editMode:", prm.grid.param.editMode)
        self.keys.forEach(function(k, idx){
          // console.log("idx:", idx, "bidx:", bidx)
          if (idx !== bidx){
            self.buttonsStruct[k].clicked = false;
            self.buttonsStruct[k].draw();
          }
        });

        // If this is cursor/note edit mode, we should highlight a note and the
        // nav buttons.
        if (prm.grid.param.editMode == "cursor"){
          // let notes = compObj.notes.filter(function(n){ return n.stampDelete == null })
          if (prm.grid.inner.oblongs.length == 0){
            alert("Use the pencil icon to write a note before trying to edit note properties.");
            // Could do extra logic here, or revise above blocks to not allow
            // transition to cursor mode.
            return
          }
          prm.navign.buttons.buttonsStruct["right"].toggle_disabled();
          prm.navign.buttons.buttonsStruct["left"].toggle_disabled();
          prm.navign.buttons.keys.forEach(function(k){
            prm.navign.buttons.buttonsStruct[k].toggle_clicked();
          });
          prm.grid.inner.selectedOblong = mu.choose_one(prm.grid.inner.oblongs);
          prm.grid.inner.selectedOblong.toggle_highlight();
          draw_components();
        }
        else if (prm.grid.param.prevEditMode == "cursor" && prm.grid.param.editMode !== "cursor"){
          // Turn off all highlighting.
          if (prm.grid.inner.selectedOblong !== undefined || prm.grid.inner.selectedOblong !== null){
            prm.grid.inner.selectedOblong.toggle_highlight();
          }
          prm.grid.inner.selectedOblong = null;
          prm.navign.buttons.buttonsStruct["right"].toggle_disabled();
          prm.navign.buttons.buttonsStruct["left"].toggle_disabled();
          prm.navign.buttons.keys.forEach(function(k){
            prm.navign.buttons.buttonsStruct[k].toggle_clicked();
          });
          draw_components();
        }
      }
    }

  }

  class TransportButtons extends Buttons {
    constructor(_buttonsStruct, _containerDimensions){
      super(_buttonsStruct, _containerDimensions);
      // Any extra properties/actions here, which could have been
      // passed into the constructor also...
      // this.subject = subject

    }

    touch_check(theGrid, theSound, theVisual){
      const self = this;
      const helperResult = self.touch_check_helper();
      if (!helperResult.click) { return }
      const buttonClick = helperResult.click;
      const bidx = helperResult.index;

      if (!self.buttonsStruct[self.keys[bidx]].disabled){
        if (prm.printConsoleLogs) { console.log("self.keys[bidx]:", self.keys[bidx]); }
        switch (self.keys[bidx]){
          case "playPause":
          if (Tone.Transport.state == "started"){
            Tone.Transport.pause();
            self.buttonsStruct["playPause"].set_image(playImg);
          }
          else {
            theSound.schedule_events(compObj, prodObj, theGrid);
            Tone.Transport.start();
            self.buttonsStruct["playPause"].set_image(pauseImg);
          }
          self.keys.forEach(function(k, idx){
            self.buttonsStruct[k].draw();
          });
          break
          case "changeInstr":
          theSound.increment_staff_no();
          theSound.selectedInstr = theSound.instr[theSound.staffNo];
          self.buttonsStruct["changeInstr"].set_image(theSound.iicons[theSound.staffNo]);
          theGrid.param.mnns = theGrid.get_mnns(theGrid.param.pcs, instrData[theSound.instrKeys[theSound.staffNo]].range);
          // Alter appearance of cells based on this new range.
          self.keys.forEach(function(k, idx){
            self.buttonsStruct[k].draw();
          });
          break
          case "help":
          theVisual.help.toggle_help();
          if (Tone.Transport.state == "started"){
            Tone.Transport.pause();
            self.buttonsStruct["playPause"].toggle_clicked();
            self.buttonsStruct["playPause"].set_image(playImg);
          }
          theVisual.draw();
          break
          default:
          console.log("SHOULD NOT GET HERE!");
        }


      }
    }

  }

  class GranularityButtons extends Buttons {
    constructor(_buttonsStruct, _containerDimensions){
      super(_buttonsStruct, _containerDimensions);
      // Any extra properties/actions here, which could have been
      // passed into the constructor also...
      // this.subject = subject

    }

    touch_check(){
      const self = this;
      const helperResult = self.touch_check_helper();
      if (!helperResult.click) { return }
      const buttonClick = helperResult.click;
      const bidx = helperResult.index;

      if (!self.buttonsStruct[self.keys[bidx]].disabled){
        if (prm.printConsoleLogs) { console.log("self.keys[bidx]:", self.keys[bidx]); }
        switch (self.keys[bidx]){
          case "granularity":
          console.log("We got to granularity touch!!!");
          prm.gran.index = (prm.gran.index + 1) % prm.gran.options.length;
          prm.gran.value = prm.gran.options[prm.gran.index];
          self.buttonsStruct["granularity"].set_image(prm.gran.img[prm.gran.index]);
          // Suppress the toggle for this type of button.
          self.buttonsStruct[self.keys[bidx]].toggle_clicked();
          self.buttonsStruct[self.keys[bidx]].draw();
          break
          default:
          console.log("SHOULD NOT GET HERE!");
        }
        // General draw.
        // self.keys.forEach(function(k, idx){
        //   self.buttonsStruct[k].draw()
        // })

      }
    }

  }

  class NavigationButtons extends Buttons {
    constructor(_buttonsStruct, _containerDimensions){
      super(_buttonsStruct, _containerDimensions);
      // Any extra properties/actions here, which could have been
      // passed into the constructor also...
      // this.subject = subject

    }

    touch_check(theGrid, theSound){
      const self = this;
      const helperResult = self.touch_check_helper();
      if (!helperResult.click) { return }
      const buttonClick = helperResult.click;
      const bidx = helperResult.index;

      if (!self.buttonsStruct[self.keys[bidx]].disabled){
        if (prm.printConsoleLogs) { console.log("self.keys[bidx]:", self.keys[bidx]); }

        // Remember, these buttons serve a dual purpose (moving the screen and
        // moving selected notes) so differentiate between that here.
        if (theGrid.param.editMode == "cursor"){
          theSound.check_and_implement_edit(compObj, theGrid.inner.selectedOblong.idNote, self.keys[bidx], prm.gran.value);
        }
        else {
          switch (self.keys[bidx]){
            case "up":
            if (theGrid.param.topMnn == theGrid.param.mnns.length - 2){
              // Can't go any higher after this, because the top row would be
              // above indices of mnns. Disable button.
              self.buttonsStruct["up"].toggle_disabled();
            }
            if (self.buttonsStruct["down"].disabled){
              // Re-enable a previously disabled button.
              self.buttonsStruct["down"].toggle_disabled();
            }
            theGrid.param.topMnn++;
            break
            case "down":
            if (theGrid.param.topMnn - theGrid.inner.nosRow == 0){
              // Can't go any lower after this, because the bottom row would be
              // below zeroth index of mnns. Disable button.
              self.buttonsStruct["down"].toggle_disabled();
            }
            if (self.buttonsStruct["up"].disabled){
              // Re-enable a previously disabled button.
              self.buttonsStruct["up"].toggle_disabled();
            }
            theGrid.param.topMnn--;
            break
            case "left":
            theGrid.param.leftInt--;
            break
            case "right":
            theGrid.param.leftInt++;
            break
            default:
            console.log("SHOULD NOT GET HERE!");
          }
          console.log("topMnn from touch_navign_buttons_check:", theGrid.param.topMnn);
          theGrid.inner.oblongs = comp_obj2oblongs(compObj, theGrid.param.leftInt, theGrid.inner.nosCol, theGrid.param.topMnn, theGrid.inner.nosRow, prm.gran.value);
        }
        // Suppress the toggle for this type of button.
        self.buttonsStruct[self.keys[bidx]].toggle_clicked();
        theGrid.draw();

      }
    }

  }

  class EnvelopeButtons extends Buttons {
    constructor(_buttonsStruct, _containerDimensions){
      super(_buttonsStruct, _containerDimensions);
      // Any extra properties/actions here, which could have been
      // passed into the constructor also...
      // this.subject = subject

    }

    touch_check(envEd){
      const self = this;
      const helperResult = self.touch_check_helper();
      if (!helperResult.click) { return }
      const buttonClick = helperResult.click;
      const bidx = helperResult.index;

      if (!self.buttonsStruct[self.keys[bidx]].disabled){
        if (prm.printConsoleLogs) { console.log("self.keys[bidx]:", self.keys[bidx]); }

        // Enforce inability to deselect a selected env button.
        if (envEd.mode == self.keys[bidx]){
          self.buttonsStruct[self.keys[bidx]].clicked = true;
          self.buttonsStruct[self.keys[bidx]].draw();
        }
        // Enforce mutual exclusivity of the clicked-ness of the env buttons.
        envEd.prevMode = envEd.mode;
        console.log("self.keys[bidx]:", self.keys[bidx]);
        envEd.mode = self.keys[bidx];
        envEd.envelope.load(envEd.mode);
        self.keys.forEach(function(k, idx){
          if (idx !== bidx){
            self.buttonsStruct[k].clicked = false;
            // self.buttonsStruct[k].draw() // About to call draw_components() anyway...
          }
        });
        self.draw();
        envEd.envelope.draw();
      }
    }

  }

  class Cell {
    constructor(
      theCheckTint, theRowNo, theColNo, theNosRow, theNosCol,
      theGridX, theGridY, theGridWidth, theGridHeight
    ){
      // Workaround for JS context peculiarities.
      // var self = this;
      this.checkTint = theCheckTint; // Handles b/w of keyboard notes.
      this.rowNo = theRowNo;
      this.colNo = theColNo;
      this.nosRow = theNosRow;
      this.nosCol = theNosCol;
      this.gridX = theGridX;
      this.gridY = theGridY;
      this.gridWidth = theGridWidth;
      this.gridHeight = theGridHeight;
      this.x = this.gridX + this.colNo/this.nosCol*this.gridWidth;
      this.y = this.gridY + this.rowNo/this.nosRow*this.gridHeight;
      this.w = this.gridWidth/this.nosCol;
      this.h = this.gridHeight/this.nosRow;
      this.text = "";
      this.type = null;
      this.startVal = null;
      this.sf = null;
      // Possible to return something.
      // return sth;
    }

    add_text(type, startVal, sf, mnns){
      if (this.type == null){
        this.type = type;
      }
      if (this.startVal == null){
        this.startVal = startVal;
      }
      if (this.sf == null){
        this.sf = sf;
      }
      if (type == "pitch"){
        const mnn = mnns[startVal - this.rowNo];
        this.text = mu.mnn2pitch_simple(mnn);
      }
      else if (type == "ontime"){
        const val = sf*(startVal + this.colNo);
        if (Math.floor(val) !== val){
          this.text = "";
        }
        else {
          this.text = "" + val;
        }
        // this.text = "" + Math.round(10*parseFloat(sf)*(startVal + this.colNo))/10
      }
      p.textAlign(p.CENTER, p.CENTER);
      p.textSize(10);
      p.noStroke();
      p.fill(50);
      p.text(this.text, this.x + this.w/2, this.y + this.h/2);
    }

    draw(rd, highlight, mnns, topMnn){
      if (rd){
        this.gridX = rd.gridX;
        this.gridY = rd.gridY;
        this.gridWidth = rd.gridWidth;
        this.gridHeight = rd.gridHeight;
        this.x = this.gridX + this.colNo/this.nosCol*this.gridWidth;
        this.y = this.gridY + this.rowNo/this.nosRow*this.gridHeight;
        this.w = this.gridWidth/this.nosCol;
        this.h = this.gridHeight/this.nosRow;
      }
      p.strokeWeight(0.5);
      p.stroke(150);
      p.rectMode(p.CORNER);
      if (highlight){
        p.fill(190, 250, 190);
      }
      else {
        p.fill(230, 230, 230);
      }
      // p.imageMode(p.CORNER)
      if (this.checkTint){
        const mnn = mnns[topMnn - this.rowNo];
        if ([0, 2, 4, 5, 7, 9, 11].indexOf(mnn % 12) >= 0){
          // White key on piano keyboard.
          p.fill(230, 230, 230, 50);
          // p.tint(255, 80)
        }
        else {
          // Black key on piano keyboard.
          p.fill(90, 90, 90, 50);
          // p.tint(255, 200)
        }
      }
      p.rect(
        this.x + 0.05*this.w, this.y + 0.05*this.h, 0.9*this.w, 0.9*this.h, 3
      );
      // p.image(this.bgnImg, this.x + 2, this.y + 2, 5, this.h - 4)
      // p.image(this.midImg, this.x + 7, this.y + 2, this.w - 14, this.h - 4)
      // p.image(this.endImg, this.x + this.w - 7, this.y + 2, 5, this.h - 4)
      // p.noTint()
    }

    set_background(str){
      if (str == "highlight"){
        this.draw(null, true);
      }
      else {
        this.draw();
      }
      this.add_text();
    }
    // set_background(bgnImg, midImg, endImg){
    //   this.bgnImg = bgnImg, this.midImg = midImg, this.endImg = endImg
    //   this.draw()
    //   this.add_text()
    // },

    touch_check(){
      if (
        p.mouseX > this.x && p.mouseX < this.x + this.w &&
        p.mouseY > this.y && p.mouseY < this.y + this.h
      ){
        if (prm.printConsoleLogs) { console.log("In cell row " + this.rowNo + ", col " + this.colNo + "."); }
        return { rowNo: this.rowNo, colNo: this.colNo }
      }
    }
  }

  class Envelope {
    constructor(
      theName, theYVal, theActive, theX, theY, theWidth, theHeight,
      theNodeDiameter
    ){
      // Workaround for JS context peculiarities
      // const self = this
      this.name = theName;
      this.active = theActive;
      this.x = theX;
      this.y = theY;
      this.w = theWidth;
      this.h = theHeight;
      this.inner = { "x": this.x, "y": this.y, "width": this.w, "height": this.h };
      this.nodeDiameter = theNodeDiameter;
      this.nodeFill = p.color("#17baef");
      this.lineFill = p.color("#17baef");
      this.aboveLineFill = p.color("#074f66");
      this.belowLineFill = p.color("#074f66");
      this.minU = 0;
      this.maxU = 16;
      this.minV, this.maxV, this.uvData;

      // Making nodes.
      this.nodeId = 2; // Unique id for each node.
      if (theYVal == undefined){
        this.nodes = [
          new EnvelopeNode(
            0, null, 0.1, 0.5, false, this.nodeFill, this.nodeDiameter, this.inner
          ),
          new EnvelopeNode(
            1, null, 0.9, 0.5, false, this.nodeFill, this.nodeDiameter, this.inner
          )
        ];
      }
      else {
        this.nodes = [
          new EnvelopeNode(
            0, null, 0.1, theYVal, false, this.nodeFill, this.nodeDiameter,
            this.inner
          ),
          new EnvelopeNode(
            1, null, 0.9, theYVal, false, this.nodeFill, this.nodeDiameter,
            this.inner
          )
        ];
      }
      // Possible to return something.
      // return sth
    }

    draw(newX){
      if (!this.active){
        console.log("Shouldn't be drawn. Is not active!");
        return
      }
      if (newX !== undefined){
        this.x = newX;
      }
      p.fill(240);
      p.stroke(150);
      p.rect(this.x, this.y, this.w, this.h);
      for (let i = 0; i < this.nodes.length - 1; i++){
        p.line(
          this.nodes[i].pixelX, this.nodes[i].pixelY,
          this.nodes[i + 1].pixelX, this.nodes[i + 1].pixelY
        );
      }
      this.nodes.map(function(n){
        n.draw();
      });
    }

    load(str){
      if (prm.printConsoleLogs){
        console.log("Loading envelope for str:", str);
      }
      let self = this;
      let uvData;
      switch (str){
        case "tempo":
        this.minV = 50, this.maxV = 150;
        uvData = compObj.tempi.filter(function(v){
          return v.stampDelete == null
        });
        // console.log("uvData:", uvData)
        if (uvData.length == 0){
          // Stick in a default tempo of 100 bpm.
          compObj.tempi = [
            {
              "id": uuid(),
              "ontime": 0,
              "barNo": 1,
              "bpm": 100,
              "stampCreate": Date.now(),
              "stampDelete": null
            },
            {
              "id": uuid(),
              "ontime": 16,
              "barNo": 5,
              "bpm": 100,
              "stampCreate": Date.now(),
              "stampDelete": null
            }
          ];
          uvData = compObj.tempi;
          this.nodeId = 2;
          this.nodes = [
            new EnvelopeNode(
              0,
              {
                "object": "compObj",
                "property": "tempi",
                "id": uvData[0].id,
                "u": { "min": this.minU, "max": this.maxU },
                "v": { "min": this.minV, "max": this.maxV }
              },
              (uvData[0].ontime - this.minU)/(this.maxU - this.minU),
              (uvData[0].bpm - this.minV)/(this.maxV - this.minV),
              false, this.nodeFill, this.nodeDiameter, this.inner
            ),
            new EnvelopeNode(
              1,
              {
                "object": "compObj",
                "property": "tempi",
                "id": compObj.tempi[1].id,
                "u": { "min": this.minU, "max": this.maxU },
                "v": { "min": this.minV, "max": this.maxV }
              },
              1,
              (uvData[0].bpm - this.minV)/(this.maxV - this.minV),
              false, this.nodeFill, this.nodeDiameter, this.inner
            )
          ];
        }
        else if (uvData.length == 1){
          compObj.tempi.push({
            "id": uuid(),
            "ontime": 16,
            "barNo": 5,
            "bpm": uvData[0].bpm,
            "stampCreate": Date.now(),
            "stampDelete": null
          });
          this.nodeId = 2;
          this.nodes = [
            new EnvelopeNode(
              0,
              {
                "object": "compObj",
                "property": "tempi",
                "id": uvData[0].id,
                "u": { "min": this.minU, "max": this.maxU },
                "v": { "min": this.minV, "max": this.maxV }
              },
              (uvData[0].ontime - this.minU)/(this.maxU - this.minU),
              (uvData[0].bpm - this.minV)/(this.maxV - this.minV),
              false, this.nodeFill, this.nodeDiameter, this.inner
            ),
            new EnvelopeNode(
              1,
              {
                "object": "compObj",
                "property": "tempi",
                "id": compObj.tempi[1].id,
                "u": { "min": this.minU, "max": this.maxU },
                "v": { "min": this.minV, "max": this.maxV }
              },
              1,
              (compObj.tempi[1].bpm - this.minV)/(this.maxV - this.minV),
              false, this.nodeFill, this.nodeDiameter, this.inner
            )
          ];
        }
        else {
          this.nodes = [];
          uvData.forEach(function(uvd, idx){
            self.push_sorted(
              new EnvelopeNode(
                idx,
                {
                  "object": "compObj",
                  "property": "tempi",
                  "id": uvd.id,
                  "u": { "min": self.minU, "max": self.maxU },
                  "v": { "min": self.minV, "max": self.maxV }
                },
                (uvd.ontime - self.minU)/(self.maxU - self.minU),
                (uvd.bpm - self.minV)/(self.maxV - self.minV),
                false, self.nodeFill, self.nodeDiameter, self.inner
              )
            );
          });
          this.nodeId = this.nodes.length;
        }
        break
        case "volume":
        this.minV = 0, this.maxV = 1;
        uvData = prodObj.volume.filter(function(v){
          return v.stampDelete == null
        });
        if (uvData.length == 0){
          // Populate with a default.
          prodObj.volume = [
            {
              "id": uuid(),
              "ontime": 0,
              "barNo": 1,
              "beatNo": 1,
              "val": 0.5,
              "staffNo": 0,
              "stampCreate": Date.now(),
              "stampDelete": null
            },
            {
              "id": uuid(),
              "ontime": 16,
              "barNo": 5,
              "beatNo": 1,
              "val": 0.5,
              "staffNo": 0,
              "stampCreate": Date.now(),
              "stampDelete": null
            }
          ];
          uvData = prodObj.volume;
          this.nodeId = 2;
          this.nodes = [
            new EnvelopeNode(
              0,
              {
                "object": "prodObj",
                "property": "volume",
                "id": uvData[0].id,
                "u": { "min": this.minU, "max": this.maxU },
                "v": { "min": this.minV, "max": this.maxV }
              },
              (uvData[0].ontime - this.minU)/(this.maxU - this.minU),
              (uvData[0].val - this.minV)/(this.maxV - this.minV),
              false, this.nodeFill, this.nodeDiameter, this.inner
            ),
            new EnvelopeNode(
              1,
              {
                "object": "prodObj",
                "property": "volume",
                "id": prodObj.volume[1].id,
                "u": { "min": this.minU, "max": this.maxU },
                "v": { "min": this.minV, "max": this.maxV }
              },
              1,
              (uvData[0].val - this.minV)/(this.maxV - this.minV),
              false, this.nodeFill, this.nodeDiameter, this.inner
            )
          ];
        }
        else if (uvData.length == 1){
          prodObj.volume.push({
            "id": uuid(),
            "ontime": 16,
            "barNo": 5,
            "beatNo": 1,
            "val": uvData[0].val,
            "staffNo": 0,
            "stampCreate": Date.now(),
            "stampDelete": null
          });
          this.nodeId = 2;
          this.nodes = [
            new EnvelopeNode(
              0,
              {
                "object": "prodObj",
                "property": "volume",
                "id": uvData[0].id,
                "u": { "min": this.minU, "max": this.maxU },
                "v": { "min": this.minV, "max": this.maxV }
              },
              (uvData[0].ontime - this.minU)/(this.maxU - this.minU),
              (uvData[0].val - this.minV)/(this.maxV - this.minV),
              false, this.nodeFill, this.nodeDiameter, this.inner
            ),
            new EnvelopeNode(
              1,
              {
                "object": "prodObj",
                "property": "volume",
                "id": prodObj.volume[1].id,
                "u": { "min": this.minU, "max": this.maxU },
                "v": { "min": this.minV, "max": this.maxV }
              },
              1,
              (prodObj.volume[1].val - this.minV)/(this.maxV - this.minV),
              false, this.nodeFill, this.nodeDiameter, this.inner
            )
          ];
        }
        else {
          this.nodes = [];
          uvData.forEach(function(uvd, idx){
            self.push_sorted(
              new EnvelopeNode(
                idx,
                {
                  "object": "prodObj",
                  "property": "volume",
                  "id": uvd.id,
                  "u": { "min": self.minU, "max": self.maxU },
                  "v": { "min": self.minV, "max": self.maxV }
                },
                (uvd.ontime - self.minU)/(self.maxU - self.minU),
                (uvd.val - self.minV)/(self.maxV - self.minV),
                false, self.nodeFill, self.nodeDiameter, self.inner
              )
            );
          });
          this.nodeId = this.nodes.length;
        }
        break
        case "pan":
        this.minV = -1, this.maxV = 1;
        uvData = prodObj.pan.filter(function(v){
          return v.stampDelete == null
        });
        if (uvData.length == 0){
          // Stick in a default pan of 0 (centre).
          prodObj.pan = [
            {
              "id": uuid(),
              "ontime": 0,
              "barNo": 1,
              "beatNo": 1,
              "val": 0,
              "staffNo": 0,
              "stampCreate": Date.now(),
              "stampDelete": null
            },
            {
              "id": uuid(),
              "ontime": 16,
              "barNo": 5,
              "beatNo": 1,
              "val": 0,
              "staffNo": 0,
              "stampCreate": Date.now(),
              "stampDelete": null
            }
          ];
          uvData = prodObj.pan;
          this.nodeId = 2;
          this.nodes = [
            new EnvelopeNode(
              0,
              {
                "object": "prodObj",
                "property": "pan",
                "id": uvData[0].id,
                "u": { "min": this.minU, "max": this.maxU },
                "v": { "min": this.minV, "max": this.maxV }
              },
              (uvData[0].ontime - this.minU)/(this.maxU - this.minU),
              (uvData[0].val - this.minV)/(this.maxV - this.minV),
              false, this.nodeFill, this.nodeDiameter, this.inner
            ),
            new EnvelopeNode(
              1,
              {
                "object": "prodObj",
                "property": "pan",
                "id": prodObj.pan[1].id,
                "u": { "min": this.minU, "max": this.maxU },
                "v": { "min": this.minV, "max": this.maxV }
              },
              1,
              (uvData[0].val - this.minV)/(this.maxV - this.minV),
              false, this.nodeFill, this.nodeDiameter, this.inner
            )
          ];
        }
        else if (uvData.length == 1){
          prodObj.pan.push({
            "id": uuid(),
            "ontime": 16,
            "barNo": 5,
            "beatNo": 1,
            "val": uvData[0].val,
            "staffNo": 0,
            "stampCreate": Date.now(),
            "stampDelete": null
          });
          this.nodeId = 2;
          this.nodes = [
            new EnvelopeNode(
              0,
              {
                "object": "prodObj",
                "property": "pan",
                "id": uvData[0].id,
                "u": { "min": this.minU, "max": this.maxU },
                "v": { "min": this.minV, "max": this.maxV }
              },
              (uvData[0].ontime - this.minU)/(this.maxU - this.minU),
              (uvData[0].val - this.minV)/(this.maxV - this.minV),
              false, this.nodeFill, this.nodeDiameter, this.inner
            ),
            new EnvelopeNode(
              1,
              {
                "object": "prodObj",
                "property": "pan",
                "id": prodObj.pan[1].id,
                "u": { "min": this.minU, "max": this.maxU },
                "v": { "min": this.minV, "max": this.maxV }
              },
              1,
              (prodObj.pan[1].val - this.minV)/(this.maxV - this.minV),
              false, this.nodeFill, this.nodeDiameter, this.inner
            )
          ];
        }
        else {
          this.nodes = [];
          uvData.forEach(function(uvd, idx){
            self.push_sorted(
              new EnvelopeNode(
                idx,
                {
                  "object": "prodOb",
                  "property": "pan",
                  "id": uvd.id,
                  "u": { "min": self.minU, "max": self.maxU },
                  "v": { "min": self.minV, "max": self.maxV }
                },
                (uvd.ontime - self.minU)/(self.maxU - self.minU),
                (uvd.val - self.minV)/(self.maxV - self.minV),
                false, self.nodeFill, self.nodeDiameter, self.inner
              )
            );
          });
          this.nodeId = this.nodes.length;
        }
        break
        case "reverb room size":
        this.minV = 0, this.maxV = 1;
        uvData = prodObj.reverb.roomSize.filter(function(v){
          return v.stampDelete == null
        });
        if (uvData.length == 0){
          // Populate with a default.
          prodObj.reverb.roomSize = [
            {
              "id": uuid(),
              "ontime": 0,
              "barNo": 1,
              "beatNo": 1,
              "val": 0,
              "staffNo": 0,
              "stampCreate": Date.now(),
              "stampDelete": null
            },
            {
              "id": uuid(),
              "ontime": 16,
              "barNo": 5,
              "beatNo": 1,
              "val": 0,
              "staffNo": 0,
              "stampCreate": Date.now(),
              "stampDelete": null
            }
          ];
          uvData = prodObj.reverb.roomSize;
          this.nodeId = 2;
          this.nodes = [
            new EnvelopeNode(
              0,
              {
                "object": "prodObj",
                "property": ["reverb", "roomSize"],
                "id": uvData[0].id,
                "u": { "min": this.minU, "max": this.maxU },
                "v": { "min": this.minV, "max": this.maxV }
              },
              (uvData[0].ontime - this.minU)/(this.maxU - this.minU),
              (uvData[0].val - this.minV)/(this.maxV - this.minV),
              false, this.nodeFill, this.nodeDiameter, this.inner
            ),
            new EnvelopeNode(
              1,
              {
                "object": "prodObj",
                "property": ["reverb", "roomSize"],
                "id": prodObj.reverb.roomSize[1].id,
                "u": { "min": this.minU, "max": this.maxU },
                "v": { "min": this.minV, "max": this.maxV }
              },
              1,
              (uvData[0].val - this.minV)/(this.maxV - this.minV),
              false, this.nodeFill, this.nodeDiameter, this.inner
            )
          ];
        }
        else if (uvData.length == 1){
          prodObj.reverb.roomSize.push({
            "id": uuid(),
            "ontime": 16,
            "barNo": 5,
            "beatNo": 1,
            "val": uvData[0].val,
            "staffNo": 0,
            "stampCreate": Date.now(),
            "stampDelete": null
          });
          this.nodeId = 2;
          this.nodes = [
            new EnvelopeNode(
              0,
              {
                "object": "prodObj",
                "property": ["reverb", "roomSize"],
                "id": uvData[0].id,
                "u": { "min": this.minU, "max": this.maxU },
                "v": { "min": this.minV, "max": this.maxV }
              },
              (uvData[0].ontime - this.minU)/(this.maxU - this.minU),
              (uvData[0].val - this.minV)/(this.maxV - this.minV),
              false, this.nodeFill, this.nodeDiameter, this.inner
            ),
            new EnvelopeNode(
              1,
              {
                "object": "prodObj",
                "property": ["reverb", "roomSize"],
                "id": prodObj.reverb.roomSize[1].id,
                "u": { "min": this.minU, "max": this.maxU },
                "v": { "min": this.minV, "max": this.maxV }
              },
              1,
              (prodObj.reverb.roomSize[1].val - this.minV)/(this.maxV - this.minV),
              false, this.nodeFill, this.nodeDiameter, this.inner
            )
          ];
        }
        else {
          this.nodes = [];
          uvData.forEach(function(uvd, idx){
            self.push_sorted(
              new EnvelopeNode(
                idx,
                {
                  "object": "prodObj",
                  "property": ["reverb", "roomSize"],
                  "id": uvd.id,
                  "u": { "min": self.minU, "max": self.maxU },
                  "v": { "min": self.minV, "max": self.maxV }
                },
                (uvd.ontime - self.minU)/(self.maxU - self.minU),
                (uvd.val - self.minV)/(self.maxV - self.minV),
                false, self.nodeFill, self.nodeDiameter, self.inner
              )
            );
          });
          this.nodeId = this.nodes.length;
        }
        break
        case "reverb wet":
        this.minV = 0, this.maxV = 1;
        uvData = prodObj.reverb.wet.filter(function(v){
          return v.stampDelete == null
        });
        if (uvData.length == 0){
          // Populate with a default.
          prodObj.reverb.wet = [
            {
              "id": uuid(),
              "ontime": 0,
              "barNo": 1,
              "beatNo": 1,
              "val": 0,
              "staffNo": 0,
              "stampCreate": Date.now(),
              "stampDelete": null
            },
            {
              "id": uuid(),
              "ontime": 16,
              "barNo": 5,
              "beatNo": 1,
              "val": 0,
              "staffNo": 0,
              "stampCreate": Date.now(),
              "stampDelete": null
            }
          ];
          uvData = prodObj.reverb.wet;
          this.nodeId = 2;
          this.nodes = [
            new EnvelopeNode(
              0,
              {
                "object": "prodObj",
                "property": ["reverb", "wet"],
                "id": uvData[0].id,
                "u": { "min": this.minU, "max": this.maxU },
                "v": { "min": this.minV, "max": this.maxV }
              },
              (uvData[0].ontime - this.minU)/(this.maxU - this.minU),
              (uvData[0].val - this.minV)/(this.maxV - this.minV),
              false, this.nodeFill, this.nodeDiameter, this.inner
            ),
            new EnvelopeNode(
              1,
              {
                "object": "prodObj",
                "property": ["reverb", "wet"],
                "id": prodObj.reverb.wet[1].id,
                "u": { "min": this.minU, "max": this.maxU },
                "v": { "min": this.minV, "max": this.maxV }
              },
              1,
              (uvData[0].val - this.minV)/(this.maxV - this.minV),
              false, this.nodeFill, this.nodeDiameter, this.inner
            )
          ];
        }
        else if (uvData.length == 1){
          prodObj.reverb.wet.push({
            "id": uuid(),
            "ontime": 16,
            "barNo": 5,
            "beatNo": 1,
            "val": uvData[0].val,
            "staffNo": 0,
            "stampCreate": Date.now(),
            "stampDelete": null
          });
          this.nodeId = 2;
          this.nodes = [
            new EnvelopeNode(
              0,
              {
                "object": "prodObj",
                "property": ["reverb", "wet"],
                "id": uvData[0].id,
                "u": { "min": this.minU, "max": this.maxU },
                "v": { "min": this.minV, "max": this.maxV }
              },
              (uvData[0].ontime - this.minU)/(this.maxU - this.minU),
              (uvData[0].val - this.minV)/(this.maxV - this.minV),
              false, this.nodeFill, this.nodeDiameter, this.inner
            ),
            new EnvelopeNode(
              1,
              {
                "object": "prodObj",
                "property": ["reverb", "wet"],
                "id": prodObj.reverb.wet[1].id,
                "u": { "min": this.minU, "max": this.maxU },
                "v": { "min": this.minV, "max": this.maxV }
              },
              1,
              (prodObj.reverb.wet[1].val - this.minV)/(this.maxV - this.minV),
              false, this.nodeFill, this.nodeDiameter, this.inner
            )
          ];
        }
        else {
          this.nodes = [];
          uvData.forEach(function(uvd, idx){
            self.push_sorted(
              new EnvelopeNode(
                idx,
                {
                  "object": "prodObj",
                  "property": ["reverb", "wet"],
                  "id": uvd.id,
                  "u": { "min": self.minU, "max": self.maxU },
                  "v": { "min": self.minV, "max": self.maxV }
                },
                (uvd.ontime - self.minU)/(self.maxU - self.minU),
                (uvd.val - self.minV)/(self.maxV - self.minV),
                false, self.nodeFill, self.nodeDiameter, self.inner
              )
            );
          });
          this.nodeId = this.nodes.length;
        }
        break
        default:
        console.log("SHOULD NOT GET HERE!");
      }
      this.active = true;
      this.draw();
    }

    onclick(str, theGrid, theSound){
      if (prm.printConsoleLogs) { console.log("Envelope \"" + this.name + "\" has been clicked!"); }
      const xLoc = (p.mouseX - this.inner.x - this.nodeDiameter/2)/(this.inner.width - this.nodeDiameter);
      const yLoc = 1 - (p.mouseY - this.inner.y - this.nodeDiameter/2)/(this.inner.height - this.nodeDiameter);
      if (prm.printConsoleLogs) { console.log("xLoc:", xLoc, "yLoc:", yLoc); }
      // Check if the click is on an existing node.
      let nodeClick = false;
      let nidx = 0;
      while (nidx < this.nodes.length && !nodeClick){
        nodeClick = this.nodes[nidx].touch_check();
        nidx++;
      }
      if (prm.printConsoleLogs) { console.log("nodeClick:", nodeClick); }

      if (nodeClick){
        nidx--;
        if (prm.printConsoleLogs) { console.log("nidx:", nidx); }
        // A touch has started on an existing node. The node needs to move with
        // the touch.
        this.nodes[nidx].move("touchStarted", this, nidx, theGrid);
        // Delete and create.
      }
      else {
        // The touch started was not on an existing node. Make a new one.
        if (this.nodes.filter(function(n){ return n.stampDelete !== null }).length == 8){
          alert("No more than eight nodes please!");
          return
        }
        // Create.
        let id, ontime, bb, ctx, val;
        switch (str){
          case "tempo":
          id = uuid();
          ontime = this.minU + (this.maxU - this.minU)*xLoc;
          bb = mu.bar_and_beat_number_of_ontime(
            ontime, compObj.timeSignatures
          );
          const bpm = this.minV + (this.maxV - this.minV)*yLoc;
          ctx = {
            "object": "compObj",
            "property": "tempi",
            "id": id,
            "u": { "min": this.minU, "max": this.maxU },
            "v": { "min": this.minV, "max": this.maxV }
          };
          compObj.tempi.push({
            "id": id,
            "ontime": ontime,
            "barNo": bb[0],
            "bpm": bpm,
            "stampCreate": Date.now(),
            "stampDelete": null
          });
          compObj.tempi = compObj.tempi.sort(function(a, b){ return a.ontime - b.ontime });
          // console.log("compObj.tempi:", compObj.tempi)
          break
          case "volume":
          id = uuid();
          ontime = this.minU + (this.maxU - this.minU)*xLoc;
          bb = mu.bar_and_beat_number_of_ontime(
            ontime, compObj.timeSignatures
          );
          val = this.minV + (this.maxV - this.minV)*yLoc;
          ctx = {
            "object": "prodObj",
            "property": "volume",
            "id": id,
            "u": { "min": this.minU, "max": this.maxU },
            "v": { "min": this.minV, "max": this.maxV }
          };
          prodObj.volume.push({
            "id": id,
            "ontime": ontime,
            "barNo": bb[0],
            "beatNo": bb[1],
            "val": val,
            "staffNo": 0,
            "stampCreate": Date.now(),
            "stampDelete": null
          });
          prodObj.volume = prodObj.volume.sort(function(a, b){ return a.ontime - b.ontime });
          // console.log("prodObj.volume:", prodObj.volume)
          break
          case "pan":
          id = uuid();
          ontime = this.minU + (this.maxU - this.minU)*xLoc;
          bb = mu.bar_and_beat_number_of_ontime(
            ontime, compObj.timeSignatures
          );
          val = this.minV + (this.maxV - this.minV)*yLoc;
          ctx = {
            "object": "prodObj",
            "property": "pan",
            "id": id,
            "u": { "min": this.minU, "max": this.maxU },
            "v": { "min": this.minV, "max": this.maxV }
          };
          prodObj.pan.push({
            "id": id,
            "ontime": ontime,
            "barNo": bb[0],
            "beatNo": bb[1],
            "val": val,
            "staffNo": 0,
            "stampCreate": Date.now(),
            "stampDelete": null
          });
          prodObj.pan = prodObj.pan.sort(function(a, b){ return a.ontime - b.ontime });
          // console.log("prodObj.pan:", prodObj.pan)
          break
          case "reverb room size":
          id = uuid();
          ontime = this.minU + (this.maxU - this.minU)*xLoc;
          bb = mu.bar_and_beat_number_of_ontime(
            ontime, compObj.timeSignatures
          );
          val = this.minV + (this.maxV - this.minV)*yLoc;
          ctx = {
            "object": "prodObj",
            "property": ["reverb", "roomSize"],
            "id": id,
            "u": { "min": this.minU, "max": this.maxU },
            "v": { "min": this.minV, "max": this.maxV }
          };
          prodObj.reverb.roomSize.push({
            "id": id,
            "ontime": ontime,
            "barNo": bb[0],
            "beatNo": bb[1],
            "val": val,
            "staffNo": 0,
            "stampCreate": Date.now(),
            "stampDelete": null
          });
          prodObj.reverb.roomSize = prodObj.reverb.roomSize.sort(function(a, b){ return a.ontime - b.ontime });
          // console.log("prodObj.reverb.roomSize:", prodObj.reverb.roomSize)
          break
          case "reverb wet":
          id = uuid();
          ontime = this.minU + (this.maxU - this.minU)*xLoc;
          bb = mu.bar_and_beat_number_of_ontime(
            ontime, compObj.timeSignatures
          );
          val = this.minV + (this.maxV - this.minV)*yLoc;
          ctx = {
            "object": "prodObj",
            "property": ["reverb", "wet"],
            "id": id,
            "u": { "min": this.minU, "max": this.maxU },
            "v": { "min": this.minV, "max": this.maxV }
          };
          prodObj.reverb.wet.push({
            "id": id,
            "ontime": ontime,
            "barNo": bb[0],
            "beatNo": bb[1],
            "val": val,
            "staffNo": 0,
            "stampCreate": Date.now(),
            "stampDelete": null
          });
          prodObj.reverb.wet = prodObj.reverb.wet.sort(function(a, b){ return a.ontime - b.ontime });
          // console.log("prodObj.reverb.wet:", prodObj.reverb.wet)
          break
          default:
          console.log("Should not get to default here!");
        }
        let newEnv = new EnvelopeNode(
          this.nodeId, ctx, xLoc, yLoc, true, this.nodeFill, this.nodeDiameter,
          this.inner
        );
        this.push_sorted(newEnv);
        if (prm.printConsoleLogs) { console.log("this.nodes:", this.nodes); }
        this.nodeId++;
        this.draw();
        theSound.schedule_events(compObj, prodObj, theGrid);
      }
    }

    push_sorted(aNode){
      let relIdx;
      let i = 0;
      while (i < this.nodes.length){
        if (this.nodes[i].compare_to(aNode) !== -1){
          relIdx = i;
          i = this.nodes.length - 1;
        }
        i++;
      }
      if (relIdx !== undefined){
        this.nodes.splice(relIdx, 0, aNode);
      }
      else {
        this.nodes.push(aNode);
      }
    }

    toggle_active(){
      this.active = !this.active;
    }

    touch_check(touchType, str, theGrid){
      // Check if a select menu is showing or the touch is outside the envelope
      // area.
      if (
        // selectMenuShowingIdx >= 0 ||
        p.mouseX < this.x || p.mouseX > this.x + this.width ||
        p.mouseY < this.y + this.nodeDiameter/2 ||
        p.mouseY > this.y + this.height - this.nodeDiameter/2
      ){
        return
      }

      // Get the index of the node that's being moved.
      let nodeIdx;
      this.nodes.map(function(n, idx){
        if (n.beingMoved){
          nodeIdx = idx;
        }
      });

      switch (touchType){
        case "touchStarted":
        this.onclick(str, theGrid);
        break
        case "touchMoved":
        if (nodeIdx !== undefined){
          // Move node, taking into account location of left- and right-hand nodes.
          this.nodes[nodeIdx].move(touchType, this, nodeIdx, theGrid);
        }
        break
        case "touchEnded":
        if (nodeIdx !== undefined){
          this.nodes[nodeIdx].move(touchType, this, nodeIdx, theGrid);
        }
        break
        default:
        console.log("Shouldn't get to default in this switch!");
      }
    }

  }

  class EnvelopeNode {
    constructor(
      theId, theCtx, theX, theY, theBeingMoved, theFillColor, theDiameter,
      theInner
    ){
      // Workaround for JS context peculiarities
      // const self = this
      this.id = theId;
      // Whether it came from comp or prod, which property, and id. Also the min/max
      // values for the property.
      this.ctx = theCtx;
      this.x = theX;
      this.y = theY;
      this.beingMoved = theBeingMoved;
      this.fillColor = theFillColor;
      this.diameter = theDiameter;
      this.inner = theInner;
      this.pixelX = theInner.x + this.diameter/2 + (theInner.width - this.diameter)*this.x;
      this.pixelY = theInner.y + this.diameter/2 + (theInner.height - this.diameter)*(1 - this.y);
      this.pPixelX = null;
      this.pPixelY = null;

      // Possible to return something.
      // return sth
    }

    // This method returns:
    // * -1 if the node represented by "this" is lexicographically less than the
    //   node represented by "aNode" (that is this.x < aNode.x);
    // * 0 if "this" and "aNode" have exactly the same x- and y-values;
    // * +1 otherwise.
    compare_to(aNode){
      if (this.x < aNode.x){
        return -1
      }
      else if (this.x > aNode.x){
        return 1
      }
      else {
        if (this.y < aNode.y){
          return -1
        }
        else if (this.y > aNode.y){
          return 1
        }
        else {
          return 0
        }
      }
    }

    draw(){
      if (prm.printConsoleLogs) { console.log("AGAIN YES!"); }
      p.fill(this.fillColor);
      p.ellipseMode(p.CENTER);
      // console.log("this.pixelX:", this.pixelX, "this.pixelY:", this.pixelY)
      p.circle(this.pixelX, this.pixelY, this.diameter);
    }

    move(touchType, theEnv, theNodeIdx, theGrid){
      let self = this;
      // if (touchType == "touchMoved" || touchType == "touchEnded"){
        if (
          p.mouseX < self.inner.x || p.mouseX > self.inner.x + self.inner.width ||
          p.mouseY < self.inner.y || p.mouseY > self.inner.y + self.inner.height
        ){
          return;
        }

        if (touchType == "touchStarted"){
          // Store previous node location, so we can decide on touch ending
          // whether it's an attempt to delete the node.
          this.pPixelX = this.pixelX;
          this.pPixelY = this.pixelY;
        }
        else if (touchType == "touchMoved"){
          // We may need to move the oblong node.
          // Check whether moving it would go behind or beyond an existing node,
          // which we will disallow.
          let nodeL = theEnv.nodes[theNodeIdx - 1];
          let nodeR = theEnv.nodes[theNodeIdx + 1];
          if (nodeL !== undefined && nodeR !== undefined){
            const behindOrBeyond = p.mouseX < nodeL.pixelX || p.mouseX > nodeR.pixelX;
            if (prm.printConsoleLogs) { console.log("behindOrBeyond:", behindOrBeyond); }
            if (!behindOrBeyond){
              this.pixelX = p.mouseX;
              this.pixelY = p.mouseY;
              this.x = (this.pixelX - self.inner.x - this.diameter/2)/(self.inner.width - this.diameter);
              this.y = 1 - (this.pixelY - self.inner.y - this.diameter/2)/(self.inner.height - this.diameter);
            }
          }
          else {
            // Prevent moves in x-plane of outermost nodes.
            this.pixelY = p.mouseY;
            this.y = 1 - (this.pixelY - self.inner.y - this.diameter/2)/(self.inner.height - this.diameter);
          }
          theEnv.draw();
        }
        else if (touchType == "touchEnded"){
          if (prm.printConsoleLogs) { console.log("Pixel positions:", this.pixelX, this.pixelY, this.pPixelX, this.pPixelY); }
          // Is this an attempt to delete the node?
          if (p.dist(this.pixelX, this.pixelY, this.pPixelX, this.pPixelY) < 5){
            // console.log("GOT HERE!")
            // Prevent deletion of outermost nodes.
            let nodeL = theEnv.nodes[theNodeIdx - 1];
            let nodeR = theEnv.nodes[theNodeIdx + 1];
            if (nodeL !== undefined && nodeR !== undefined){
              // Communicate delete to the underlying data model here.
              let relIdx;
              if (prm.printConsoleLogs){
                console.log(this.ctx.object + ", " + this.ctx.property);
              }
              switch (this.ctx.object){
                case "compObj":
                // console.log("this.ctx.property:", this.ctx.property)
                relIdx = compObj[this.ctx.property].findIndex(function(thing){
                  // console.log("thing:", thing)
                  return thing.id == self.ctx.id
                });
                if (relIdx >= 0){
                  compObj[this.ctx.property][relIdx].stampDelete = Date.now();
                }
                else {
                  console.log("relIdx = " + relIdx + " BUT REALLY OUGHT TO HAVE FOUND SOMETHING HERE...");
                }
                break
                case "prodObj":
                // console.log("this.ctx.property:", this.ctx.property)
                if ((typeof this.ctx.property) == "string"){
                  relIdx = prodObj[this.ctx.property].findIndex(function(thing){
                    // console.log("thing:", thing)
                    return thing.id == self.ctx.id
                  });
                  if (relIdx >= 0){
                    prodObj[this.ctx.property][relIdx].stampDelete = Date.now();
                  }
                }
                else if (this.ctx.property.length == 2){
                  relIdx = prodObj[this.ctx.property[0]][this.ctx.property[1]].findIndex(function(thing){
                    return thing.id == self.ctx.id
                  });
                  if (relIdx >= 0){
                    prodObj[this.ctx.property[0]][this.ctx.property[1]][relIdx].stampDelete = Date.now();
                  }
                }
                else {
                  console.log("relIdx = " + relIdx + " BUT REALLY OUGHT TO HAVE FOUND SOMETHING HERE...");
                }
                break
                default:
                console.log("Should not get here!");
              }
              theEnv.nodes.splice(theNodeIdx, 1);
              theEnv.draw();
            }
            else {
              // Dealing with an outernmost node.
              this.toggle_being_moved();
              // Not going to change compObj.
            }
          }
          else {
            // console.log("GOT HERE EVEN FOR A TOUCHSTARTED!")
            // console.log("touchType:", touchType)
            this.toggle_being_moved();
            // Communicate edit to the underlying data model here.
            let relIdx;
            // if (prm.printConsoleLogs){
              console.log("this:", this);
            // }
            switch (this.ctx.object + "_" + this.ctx.property){
              case "compObj_tempi":
              relIdx = compObj[this.ctx.property].findIndex(function(thing){
                // console.log("thing:", thing)
                return thing.id == self.ctx.id
              });
              console.log("relIdx from inside an EnvelopeNode move:", relIdx);
              if (relIdx >= 0){
                console.log("this.ctx:", this.ctx);
                const currTempoObj = compObj[this.ctx.property][relIdx];
                console.log("currTempoObj:", currTempoObj);
                const ontime = this.ctx.u.min + (this.ctx.u.max - this.ctx.u.min)*this.x;
                const bpm = this.ctx.v.min + (this.ctx.v.max - this.ctx.v.min)*this.y;
                console.log("bpm:", bpm);
                // Are these sufficiently different?
                if (
                  Math.abs(ontime - currTempoObj.ontime) > 0.01 ||
                  Math.abs(bpm - currTempoObj.bpm) > 0.01
                ){
                  console.log("Sufficiently different. Proceeding to underlying data model.");
                  // Handle stampDelete.
                  currTempoObj.stampDelete = Date.now();
                  // Handle creation of new tempi object.
                  const id = uuid();
                  const idEditOf = this.ctx.id;
                  const bb = mu.bar_and_beat_number_of_ontime(
                    ontime, compObj.timeSignatures
                  );
                  ctx = {
                    "object": "compObj",
                    "property": "tempi",
                    "id": id,
                    "u": { "min": this.ctx.u.min, "max": this.ctx.u.max },
                    "v": { "min": this.ctx.v.min, "max": this.ctx.v.max }
                  };
                  compObj.tempi.push({
                    "id": id,
                    "idEditOf": idEditOf,
                    "ontime": ontime,
                    "barNo": bb[0],
                    "bpm": bpm,
                    "stampCreate": Date.now(),
                    "stampDelete": null
                  });
                  compObj.tempi = compObj.tempi.sort(function(a, b){ return a.ontime - b.ontime });
                  // Transfer context.
                  // console.log("ctx:", ctx)
                  this.ctx = ctx;
                }
              }
              else {
                console.log("relIdx = " + relIdx + " BUT REALLY OUGHT TO HAVE FOUND SOMETHING HERE...");
              }
              break
              case "prodObj_volume":
              relIdx = prodObj[this.ctx.property].findIndex(function(thing){
                // console.log("thing:", thing)
                return thing.id == self.ctx.id
              });
              if (relIdx >= 0){
                const currProdObj = prodObj[this.ctx.property][relIdx];
                const ontime = this.ctx.u.min + (this.ctx.u.max - this.ctx.u.min)*this.x;
                const val = this.ctx.v.min + (this.ctx.v.max - this.ctx.v.min)*this.y;
                // Are these sufficiently different?
                if (
                  Math.abs(ontime - currProdObj.ontime) > 0.01 ||
                  Math.abs(val - currProdObj.val) > 0.01
                ){
                  // Handle stampDelete.
                  currProdObj.stampDelete = Date.now();
                  // Handle creation of new tempi object.
                  const id = uuid();
                  const idEditOf = this.ctx.id;
                  const bb = mu.bar_and_beat_number_of_ontime(
                    ontime, compObj.timeSignatures
                  );
                  ctx = {
                    "object": "prodObj",
                    "property": "volume",
                    "id": id,
                    "u": { "min": this.ctx.u.min, "max": this.ctx.u.max },
                    "v": { "min": this.ctx.v.min, "max": this.ctx.v.max }
                  };
                  prodObj.volume.push({
                    "id": id,
                    "idEditOf": idEditOf,
                    "ontime": ontime,
                    "barNo": bb[0],
                    "beatNo": bb[1],
                    "val": val,
                    "staffNo": 0,
                    "stampCreate": Date.now(),
                    "stampDelete": null
                  });
                  prodObj.volume = prodObj.volume.sort(function(a, b){ return a.ontime - b.ontime });
                  // Transfer context.
                  // console.log("ctx:", ctx)
                  this.ctx = ctx;
                }
              }
              else {
                console.log("relIdx = " + relIdx + " BUT REALLY OUGHT TO HAVE FOUND SOMETHING HERE...");
              }
              break
              case "prodObj_pan":
              relIdx = prodObj[this.ctx.property].findIndex(function(thing){
                // console.log("thing:", thing)
                return thing.id == self.ctx.id
              });
              if (relIdx >= 0){
                const currProdObj = prodObj[this.ctx.property][relIdx];
                const ontime = this.ctx.u.min + (this.ctx.u.max - this.ctx.u.min)*this.x;
                const val = this.ctx.v.min + (this.ctx.v.max - this.ctx.v.min)*this.y;
                // Are these sufficiently different?
                if (
                  Math.abs(ontime - currProdObj.ontime) > 0.01 ||
                  Math.abs(val - currProdObj.val) > 0.01
                ){
                  // Handle stampDelete.
                  currProdObj.stampDelete = Date.now();
                  // Handle creation of new pan object.
                  const id = uuid();
                  const idEditOf = this.ctx.id;
                  const bb = mu.bar_and_beat_number_of_ontime(
                    ontime, compObj.timeSignatures
                  );
                  ctx = {
                    "object": "prodObj",
                    "property": "pan",
                    "id": id,
                    "u": { "min": this.ctx.u.min, "max": this.ctx.u.max },
                    "v": { "min": this.ctx.v.min, "max": this.ctx.v.max }
                  };
                  prodObj.pan.push({
                    "id": id,
                    "idEditOf": idEditOf,
                    "ontime": ontime,
                    "barNo": bb[0],
                    "beatNo": bb[1],
                    "val": val,
                    "staffNo": 0,
                    "stampCreate": Date.now(),
                    "stampDelete": null
                  });
                  prodObj.pan = prodObj.pan.sort(function(a, b){ return a.ontime - b.ontime });
                  // Transfer context.
                  // console.log("ctx:", ctx)
                  this.ctx = ctx;
                }
              }
              else {
                console.log("relIdx = " + relIdx + " BUT REALLY OUGHT TO HAVE FOUND SOMETHING HERE...");
              }
              break
              case "prodObj_reverb,roomSize":
              relIdx = prodObj[this.ctx.property[0]][this.ctx.property[1]].findIndex(function(thing){
                // console.log("thing:", thing)
                return thing.id == self.ctx.id
              });
              if (relIdx >= 0){
                const currProdObj = prodObj[this.ctx.property[0]][this.ctx.property[1]][relIdx];
                const ontime = this.ctx.u.min + (this.ctx.u.max - this.ctx.u.min)*this.x;
                const val = this.ctx.v.min + (this.ctx.v.max - this.ctx.v.min)*this.y;
                // Are these sufficiently different?
                if (
                  Math.abs(ontime - currProdObj.ontime) > 0.01 ||
                  Math.abs(val - currProdObj.val) > 0.01
                ){
                  // Handle stampDelete.
                  currProdObj.stampDelete = Date.now();
                  // Handle creation of new tempi object.
                  const id = uuid();
                  const idEditOf = this.ctx.id;
                  const bb = mu.bar_and_beat_number_of_ontime(
                    ontime, compObj.timeSignatures
                  );
                  ctx = {
                    "object": "prodObj",
                    "property": ["reverb", "roomSize"],
                    "id": id,
                    "u": { "min": this.ctx.u.min, "max": this.ctx.u.max },
                    "v": { "min": this.ctx.v.min, "max": this.ctx.v.max }
                  };
                  prodObj.reverb.roomSize.push({
                    "id": id,
                    "idEditOf": idEditOf,
                    "ontime": ontime,
                    "barNo": bb[0],
                    "beatNo": bb[1],
                    "val": val,
                    "staffNo": 0,
                    "stampCreate": Date.now(),
                    "stampDelete": null
                  });
                  prodObj.reverb.roomSize = prodObj.reverb.roomSize.sort(function(a, b){ return a.ontime - b.ontime });
                  // Transfer context.
                  // console.log("ctx:", ctx)
                  this.ctx = ctx;
                }
              }
              else {
                console.log("relIdx = " + relIdx + " BUT REALLY OUGHT TO HAVE FOUND SOMETHING HERE...");
              }
              break
              case "prodObj_reverb,wet":
              relIdx = prodObj[this.ctx.property[0]][this.ctx.property[1]].findIndex(function(thing){
                // console.log("thing:", thing)
                return thing.id == self.ctx.id
              });
              if (relIdx >= 0){
                const currProdObj = prodObj[this.ctx.property[0]][this.ctx.property[1]][relIdx];
                const ontime = this.ctx.u.min + (this.ctx.u.max - this.ctx.u.min)*this.x;
                const val = this.ctx.v.min + (this.ctx.v.max - this.ctx.v.min)*this.y;
                // Are these sufficiently different?
                if (
                  Math.abs(ontime - currProdObj.ontime) > 0.01 ||
                  Math.abs(val - currProdObj.val) > 0.01
                ){
                  // Handle stampDelete.
                  currProdObj.stampDelete = Date.now();
                  // Handle creation of new tempi object.
                  const id = uuid();
                  const idEditOf = this.ctx.id;
                  const bb = mu.bar_and_beat_number_of_ontime(
                    ontime, compObj.timeSignatures
                  );
                  ctx = {
                    "object": "prodObj",
                    "property": ["reverb", "wet"],
                    "id": id,
                    "u": { "min": this.ctx.u.min, "max": this.ctx.u.max },
                    "v": { "min": this.ctx.v.min, "max": this.ctx.v.max }
                  };
                  prodObj.reverb.wet.push({
                    "id": id,
                    "idEditOf": idEditOf,
                    "ontime": ontime,
                    "barNo": bb[0],
                    "beatNo": bb[1],
                    "val": val,
                    "staffNo": 0,
                    "stampCreate": Date.now(),
                    "stampDelete": null
                  });
                  prodObj.reverb.wet = prodObj.reverb.wet.sort(function(a, b){ return a.ontime - b.ontime });
                  // Transfer context.
                  // console.log("ctx:", ctx)
                  this.ctx = ctx;
                }
              }
              else {
                console.log("relIdx = " + relIdx + " BUT REALLY OUGHT TO HAVE FOUND SOMETHING HERE...");
              }
              break
              default:
              console.log("Should not get here!");
            }
          }
          // console.log("compObj:", compObj)
          schedule_events(compObj, prodObj, theGrid);
        }
        else {
          console.log("Shouldn't get here!");
        }

      // }
    }

    toggle_being_moved(){
      this.beingMoved = !this.beingMoved;
    }

    touch_check(){
      if (p.dist(p.mouseX, p.mouseY, this.pixelX, this.pixelY) < this.diameter/2){
        if (prm.printConsoleLogs) { console.log("GOT TO A TOUCH CHECK IN EnvelopeNode " + this.id + "!"); }
        this.toggle_being_moved();
        return true
      }
      return false
    }

  }

  class Oblong {
    constructor(
      theBgnImg, theMidImg, theEndImg, theBeingDrawn, theRowNo, theColNo,
      theExtraCols = 0, idNote = null, gridInner
    ){
      // Workaround for JS context peculiarities.
      // var self = this;
      this.bgnImg = theBgnImg;
      this.midImg = theMidImg;
      this.endImg = theEndImg;
      this.beingDrawn = theBeingDrawn;
      this.rowNo = theRowNo;
      // console.log("this.rowNo:", this.rowNo)
      this.colNo = theColNo;
      this.extraCols = theExtraCols;
      this.idNote = idNote;
      this.x = gridInner.x + this.colNo/gridInner.nosCol*gridInner.width;
      this.y = gridInner.y + this.rowNo/gridInner.nosRow*gridInner.height;
      this.w = gridInner.width/gridInner.nosCol*(1 + this.extraCols);
      this.h = gridInner.height/gridInner.nosRow;
      this.highlight = false;
      // Possible to return something.
      // return sth;
    }

    draw(recalculateDimensions, gridInner){
      if (recalculateDimensions){
        this.x = gridInner.x + this.colNo/gridInner.nosCol*gridInner.width;
        this.y = gridInner.y + this.rowNo/gridInner.nosRow*gridInner.height;
        this.w = gridInner.width/gridInner.nosCol*(1 + this.extraCols);
        this.h = gridInner.height/gridInner.nosRow;
      }
      if (this.highlight){
        p.tint(225, 191, 105, 250);
      }
      p.imageMode(p.CORNER);
      if (this.w <= 40){
        p.image(this.midImg, this.x + 2, this.y, this.w - 4, this.h)
      }
      else {
        p.image(this.bgnImg, this.x, this.y, 20, this.h);
        p.image(this.midImg, this.x + 20, this.y, this.w - 40, this.h);
        p.image(this.endImg, this.x + this.w - 20, this.y, 20, this.h);
      }
      if (this.highlight){
        p.noTint();
      }
    }

    widen(touchType, theGrid, theSound){
      if (prm.printConsoleLogs) {
        console.log("touchType from inside Oblong.resize():", touchType);
      }
      let self = this;
      if (touchType == "touchMoved" || touchType == "touchEnded"){
        if (p.mouseX > theGrid.inner.x + theGrid.inner.width){
          const extraCols = Math.floor(
            (theGrid.inner.x + theGrid.inner.width - this.x)/(theGrid.inner.width/theGrid.inner.nosCol)
          ) - 1;
          if (prm.printConsoleLogs) { console.log("extraCols from special place:", extraCols); }
          this.extraCols = extraCols;
          this.w = theGrid.inner.width/theGrid.inner.nosCol*(1 + this.extraCols);
        }
        else if (p.mouseX > this.x + theGrid.inner.width/theGrid.inner.nosCol){
          // We may need to make the oblong wider.
          const extraCols = Math.floor((p.mouseX - this.x)/(theGrid.inner.width/theGrid.inner.nosCol));
          if (prm.printConsoleLogs) { console.log("extraCols:", extraCols); }
          // Check whether making the oblong wider will occlude an existing oblong.
          const occlusion = theGrid.inner.oblongs.filter(function(o){
            if (prm.printConsoleLogs) { console.log("o:", o); }
            if (prm.printConsoleLogs) { console.log("self:", self); }
            return !o.beingDrawn &&
            // o.rowNo == self.rowNo &&
            o.colNo > self.colNo &&
            o.colNo <= self.colNo + extraCols
          })[0];
          if (prm.printConsoleLogs) { console.log("occlusion:", occlusion); }
          if (occlusion !== undefined){
            if (prm.printConsoleLogs) { console.log("GOT TO A DEFINED OCCLUSION!"); }
            return;
          }
          if (touchType == "touchMoved"){
            this.w = p.mouseX - this.x;
          }
          else if (touchType == "touchEnded"){
            if (prm.printConsoleLogs) {
              console.log("GOT TO SNAP!");
            }
            this.extraCols = extraCols;
            this.w = theGrid.inner.width/theGrid.inner.nosCol*(1 + this.extraCols);
          }
        }
        this.draw();
      }
      if (touchType == "touchEnded"){
        // Update the Composition object.
        let note = {
          "id": uuid(),
          "ontime": parseFloat(theGrid.param.gran.value)*(this.colNo - theGrid.param.leftInt),
          "MNN": theGrid.param.mnns[theGrid.param.topMnn - this.rowNo],
          "duration": parseFloat(theGrid.param.gran.value)*(1 + this.extraCols),
          "velocity": 0.5, // NEEDS THINKING ABOUT!
          "staffNo": theSound.staffNo,
          "voiceNo": 0,
          "oblongEntry": {
            "granularity": theGrid.param.gran.value,
            "colNo": this.colNo
          }
        };
        const bbOn = mu.bar_and_beat_number_of_ontime(
          note.ontime,
          compObj.timeSignatures
        );
        note.barOn = bbOn[0];
        note.beatOn = bbOn[1];
        note.offtime = note.ontime + note.duration;
        const bbOff = mu.bar_and_beat_number_of_ontime(
          note.offtime,
          compObj.timeSignatures
        );
        note.barOff = bbOff[0];
        note.beatOff = bbOff[1];
        let fsm;
        if (compObj.notes.length > 0){
          fsm = mu.fifth_steps_mode(
            mu.comp_obj2note_point_set(compObj),
            mu.krumhansl_and_kessler_key_profiles
          );
        }
        else {
          fsm = ["C major", 1, 0, 0];
        }
        if (fsm[0] !== compObj.keySignatures[0]){
          compObj.keySignatures = [{
            "barNo": 1,
            "keyName": fsm[0],
            "fifthSteps": fsm[2],
            "mode": fsm[3],
            "staffNo": 0,
            "ontime": 0
          }];
        }
        note.MPN = mu.guess_morphetic(note.MNN, fsm[2], fsm[3]);
        note.pitch = mu.midi_note_morphetic_pair2pitch_and_octave(
          note.MNN, note.MPN
        );
        note.stampCreate = Date.now();
        note.stampDelete = null;
        compObj.notes.push(note);
        this.idNote = note.id;
        theSound.schedule_events(compObj, prodObj, theGrid);
      }
    }

    touch_check(){
      if (
        p.mouseX > this.x && p.mouseX < this.x + this.w &&
        p.mouseY > this.y && p.mouseY < this.y + this.h
      ){
        if (prm.printConsoleLogs) { console.log("Oblong at row " + this.rowNo + ", col " + this.colNo + "."); }
        return { row: this.rowNo, col: this.colNo }
      }
    }

    toggle_being_drawn(){
      this.beingDrawn = !this.beingDrawn;
    }

    toggle_highlight(){
      this.highlight = !this.highlight;
    }
  }

  class Help {
    constructor(){
      // Workaround for JS context peculiarities.
      const self = this;

      this.idCurr = "Help home";


      this.displayInfo = [
        {
          "id": "Help home",
          "prev": null,
          "prevNextY": 800,
          "next": "Basic controls",
          "text": "This is a basic sequencer and work in progress. There are some\n bugs and planned feature developments. Press the ? button at any time\n to return to this \"legibility overlay\" and find out more about the\n interface and how it works.\n\n Feedback: contact@musicintelligence.co\n\n This interface was coded by Tom Collins and Christian Coulon.\n\n Press the arrow below for information on how to use the interface."
        },
        {
          "id": "Basic controls",
          "prev": "Help home",
          "prevNextY": 650,
          "next": "Changing a note",
          "text": "There is a play/pause button, as with most music interfaces!\n\n You can edit the default melody as you wish, or upload a MIDI file of\n your own containing a short (four-bar) melody by dragging and dropping\n it in the window.\n\n There are three edit modes (add note, change note, delete note)\n accessed by pressing the pencil (default), cursor, and eraser buttons,\n respectively. You can move up and down the musical scale using the up\n and down arrows. This project considered short melodies only, so the\n left and right arrows are disabled."
        },
        {
          "id": "Changing a note",
          "prev": "Basic controls",
          "prevNextY": 650,
          "next": "Granularity",
          "text": "Musical notes are represented by oblongs in the grid, with\n x-location corresponding to start time, y-location corresponding to\n pitch, and width corresponding to duration.\n\n To change an existing note, press the cursor button to enter the \"change\n note\" edit mode. The up, down, left, and right arrows switch colour\n to indicate that they can be used to move whichever note is highlighted.\n Press different notes to begin changing their properties.\n\n To change a note's duration, press the highlighted note repeatedly.\n It's duration will cycle through several options. See the next section\n to find out how to alter the granularity level at which edits can be made."
        },
        {
          "id": "Granularity",
          "prev": "Changing a note",
          "prevNextY": 450,
          "next": "Automation",
          "text": "The button inbetween the eraser and up arrow can be used to\n alter the granularity level at which edits can be made. A granularity\n of 1 (default) means edits apply at the level of whole cells on the grid;\n a granularity of 1/2 means edits apply at the level of half-cells on the\n grid, and so on."
        },
        {
          "id": "Automation",
          "prev": "Granularity",
          "prevNextY": 450,
          "next": null,
          "text": "There are four automation modes for setting time-varying levels\n (for tempo, loudness, reverb room size, and reverb mix signal), accessed\n by pressing the metronome (default), speaker, echo, and circuit buttons,\n respectively. The levels can be altered by clicking and dragging the\n nodes in the so-called \"envelope editor\" at the bottom of the interface."
        }
      ];

      this.arrowLength = 150;
      this.arrowHeadHeight = 20;
      this.textArrowGap = 70;
      this.prevX = p.width/2 - self.arrowLength - 150;
      this.nextX = p.width/2 + self.arrowLength + 150;

      // Style
      this.bgColor = 90; // p.color("#999999")
      this.opacity = 215;
      this.textColor = 230;

      // Possible to return something.
      // return sth;
    }

    draw(){
      const self = this;
      p.noStroke();
      p.fill(self.bgColor, this.opacity);
      p.rect(0, 0, p.width, p.height);
      // Display text.
      const currInfo = self.displayInfo.find(function(di){
        return di.id === self.idCurr
      });
      const textStr = currInfo["text"];
      // p.strokeWeight(1)
      p.textAlign(p.CENTER, p.TOP);
      p.textSize(28);
      p.fill(self.textColor);
      p.text(textStr, p.width/2, p.height/10);
      // White-ish
      p.strokeWeight(4);
      self.draw_close_button(self.textColor);
      // Purple
      p.strokeWeight(2);
      self.draw_close_button(200, 20, 200);
      if (currInfo.prev !== null){
        // White-ish
        p.strokeWeight(4);
        self.draw_prev_arrow(
          self.prevX,
          currInfo["prevNextY"], self.arrowLength, self.arrowHeadHeight,
          self.textColor
        );
        // Purple
        p.strokeWeight(2);
        self.draw_prev_arrow(
          self.prevX,
          currInfo["prevNextY"], self.arrowLength, self.arrowHeadHeight,
          200, 20, 200
        );
        self.draw_prev_text(
          currInfo["prev"], self.prevX,
          currInfo["prevNextY"] - self.textArrowGap
        );
      }
      if (currInfo.next !== null){
        // White-ish. -/+2s for the shadow/highlight effect.
        p.strokeWeight(4);
        self.draw_next_arrow(
          self.nextX,
          currInfo["prevNextY"], self.arrowLength, self.arrowHeadHeight,
          self.textColor
        );
        // Purple
        p.strokeWeight(2);
        self.draw_next_arrow(
          self.nextX,
          currInfo["prevNextY"], self.arrowLength, self.arrowHeadHeight,
          200, 20, 200
        );
        self.draw_next_text(
          currInfo["next"], self.nextX,
          currInfo["prevNextY"] - self.textArrowGap
        );
      }

    }

    draw_close_button(r, g, b){
      //  Close button in top-right corner
      if (g == undefined && b == undefined){
        p.stroke(r);
      }
      else {
        p.stroke(r, g, b);
      }
      p.noFill();
      p.ellipseMode(p.CENTER);
      p.ellipse(p.width - 100, 100, 100, 100);
      p.line(p.width - 100 - 35.36, 100 - 35.36, p.width - 100 + 35.36, 100 + 35.36);
      p.line(p.width - 100 - 35.36, 100 + 35.36, p.width - 100 + 35.36, 100 - 35.36);
    }

    draw_next_arrow(x, y, w, h, r, g, b){
      if (g == undefined && b == undefined){
        p.stroke(r);
      }
      else {
        p.stroke(r, g, b);
      }
      p.noFill();
      p.beginShape();
      p.vertex(x - w, y - 5);
      p.vertex(x - 20, y - 5);
      p.vertex(x - 20, y - h/2);
      p.vertex(x, y);
      p.vertex(x - 20, y + h/2);
      p.vertex(x - 20, y + 5);
      p.vertex(x - w, y + 5);
      p.endShape(p.CLOSE);
    }

    draw_next_text(str, x, y){
      p.textAlign(p.RIGHT, p.TOP);
      p.textSize(28);
      p.noStroke();
      p.fill(this.textColor);
      p.text(str, x, y);
    }

    draw_prev_arrow(x, y, w, h, r, g, b){
      if (g == undefined && b == undefined){
        p.stroke(r);
      }
      else {
        p.stroke(r, g, b);
      }
      p.noFill();
      p.beginShape();
      p.vertex(x + w, y - 5);
      p.vertex(x + 20, y - 5);
      p.vertex(x + 20, y - h/2);
      p.vertex(x, y);
      p.vertex(x + 20, y + h/2);
      p.vertex(x + 20, y + 5);
      p.vertex(x + w, y + 5);
      p.endShape(p.CLOSE);
    }

    draw_prev_text(str, x, y){
      p.textAlign(p.LEFT, p.TOP);
      p.textSize(28);
      p.noStroke();
      p.fill(this.textColor);
      p.text(str, x, y);
    }

    link(idStr){
      console.log("idStr:", idStr);
      const idCandidate = this.displayInfo.find(function(di){
        return di.id === idStr
      });
      console.log("idCandidate:", idCandidate);
      if (idCandidate !== undefined){
        this.idCurr = idCandidate.id;
        draw_components();
      }
      else {
        console.log("SHOULD NOT GET HERE IN HELP!");
      }
    }

    toggle_help(){
      prm.helpMode = !prm.helpMode;
      prm.trans.buttons.buttonsStruct["help"].toggle_clicked();
      draw_components();
    }

    touch_check(){
      const self = this;
      const currInfo = self.displayInfo.find(function(di){
        return di.id === self.idCurr
      });
      if (p.dist(p.mouseX, p.mouseY, self.prevX, currInfo["prevNextY"]) < self.arrowLength){
        console.log("Touch left arrow");
        if (currInfo["prev"] !== null){
          self.link(currInfo["prev"]);
        }
      }
      else if (p.dist(p.mouseX, p.mouseY, self.nextX, currInfo["prevNextY"]) < self.arrowLength){
        console.log("Touch right arrow");
        if (currInfo["next"] !== null){
          self.link(currInfo["next"]);
        }
      }
      else {
        self.toggle_help();
      }
    }

  }

  class Dial {
    constructor(_id, _x, _y, _radius, _min = 0, _max = 1, _val = 0.5, _step = null){
      this.id = _id;
      this.x = _x;
      this.y = _y;
      this.radius = _radius;
      this.min = _min;
      this.max = _max;
      this.val = _val;
      this.step = _step;
      this.gradations = null;
      if (this.step !== null){
        let n = Math.floor((this.max - this.min)/this.step) + 1;
        this.gradations = new Array(n);
        for (let i = 0; i < n; i++){
          this.gradations[i] = this.min + this.step*i;
        }
      }
      // console.log("this.gradations:", this.gradations)

      // Pairing with Tone.js
      // this.toneObj = null
      // this.toneObjProperty = null

      // Defaults
      p.colorMode(p.RGB, 255);
      this.bgCol = p.color(50, 55, 100);
      p.colorMode(p.HSB, 100);
      this.fgCol = p.color(50, 55, 100);
      this.moving = false;
    }


    draw(){
      p.strokeWeight(3);
      p.stroke(this.fgCol);
      p.fill(this.bgCol);
      p.circle(this.x, this.y, 2*this.radius);
      p.stroke(100);
      p.line(this.x, this.y, this.x, this.y + this.radius);
      p.stroke(this.fgCol);
      const prop = (this.val - this.min)/(this.max - this.min);
      p.line(
        this.x,
        this.y,
        this.x + this.radius*p.cos(p.TWO_PI*prop - p.HALF_PI),
        this.y - this.radius*p.sin(p.TWO_PI*prop - p.HALF_PI)
      );
      let displayVal = this.val;
      if (Math.round(this.val) !== this.val){
        displayVal = Math.round(100*this.val)/100;
      }
      if (this.val >= 1000 || this.val <= -1000){
        displayVal = this.val.toExponential();
      }
      p.strokeWeight(3/5);
      p.stroke(100);
      p.noFill();
      p.textAlign(p.CENTER, p.BOTTOM);
      p.textSize(9);
      p.text(displayVal, this.x, this.y - 4);
      p.fill(this.bgCol);
      p.stroke(this.fgCol);
      p.textAlign(p.CENTER, p.CENTER);
      p.textSize(12);
      p.text(this.id, this.x, this.y + this.radius + 13);
    }


    pair(toneObj, toneObjProperty){
      this.toneObj = toneObj;
      this.toneObjProperty = toneObjProperty;
    }


    set_pair_val(){
      // console.log("this.val:", this.val)
      switch(this.toneObjProperty){
        case "volume":
        // console.log("dB:", 40*Math.log(this.val))
        this.toneObj[this.toneObjProperty].value = 40*Math.log(this.val);
        break
        case "portamento":
        this.toneObj[this.toneObjProperty] = this.val;
        // const key = this.toneObjProperty
        // this.toneObj.set({
        //   key: this.val
        // })
        break
        case "spread":
        this.toneObj[this.toneObjProperty] = this.val;
        break
        case "detune":
        this.toneObj[this.toneObjProperty].value = this.val;
        break
        case "seconds":
        this.toneObj[this.toneObjProperty] = this.val;
        break
        // Er?
      }

        // this.toneObj.set({
        //   toneObjProperty: this.val
        // })
    }


    set_val(){
      // Alpha is small +ve in first quadrant,
      // approaching +PI by end of second quadrant,
      // flips to -PI in third quadrant,
      // approaching small -ve by end of fourth quadrant.
      const alpha = p.atan2(
        this.y - p.mouseY,
        p.mouseX - this.x
      );
      // Beta is -PI in fourth quadrant,
      // approaching small -ve by end of first quadrant,
      // flips to small +ve in second quadrant,
      // approaching +PI by end of third quadrant.
      let beta;
      if (alpha > -p.HALF_PI){
        beta = alpha - p.HALF_PI;
      }
      else {
        beta = 3*p.PI/2 + alpha;
      }
      // console.log("alpha:", alpha, "beta:", beta)
      const candidateVal = p.map(
        beta,
        -p.PI, p.PI,
        this.min, this.max
      );
      // Map the candidate value to the closest gradation,
      // if a step argument was provided when constructing
      // the dial.
      if (this.step !== null){
        const ma = mu.min_argmin(
          this.gradations.map(function(g){
            return Math.abs(g - candidateVal)
          })
        );
        this.val = this.gradations[ma[1]];
      }
      else {
        this.val = candidateVal;
      }

      // If a Tone.js object property has been paired with
      // this dial, update the property on the Tone.js object.
      if (this.toneObj !== undefined && this.toneObjProperty !== undefined){
        this.set_pair_val();
      }
    }


    toggle_moving(){
      this.moving = !this.moving;
    }


    touch_check(){
      return p.dist(
        p.mouseX, p.mouseY, this.x, this.y
      ) <= this.radius
    }
  }

  class Grid {
    constructor(param, melEd){
      // Handle grid and inner grid.
      this.x = param.grid.x || melEd.x;
      this.y = param.grid.y || melEd.y + 1.25/10*melEd.height;
      this.width = param.grid.width || melEd.width;
      this.height = param.grid.height || 5/10*melEd.height;

      // Inner grid
      this.inner = {}; // param.grid.inner
      this.inner.nosRow = param.grid.inner.nosRow || 25;
      this.inner.nosCol = param.grid.inner.nosCol || 16;
      this.inner.x = param.grid.inner.x || this.x + this.width/(this.inner.nosCol + 2);
      this.inner.y = param.grid.inner.y || this.y + this.height/(this.inner.nosRow + 2);
      this.inner.width = param.grid.inner.width || this.width - 2*(this.inner.x - this.x);
      this.inner.height = param.grid.inner.height || this.height - 2*(this.inner.y - this.y);
      this.inner.cells = param.grid.inner.cells || [];
      // this.inner.oblongs = param.grid.inner.oblongs || [] // Defined below.
      this.inner.selectedOblong = param.grid.inner.selectedOblong || null;
      this.inner.oblongImg = param.grid.inner.oblongImg || [];
      this.inner.oblongImgName = param.grid.inner.oblongImgName || ["obBgn.png", "obMid.png", "obEnd.png"];
      this.inner.currBackImg = null;
      this.inner.backImg = param.grid.inner.backImg || [];
      this.inner.backImgName = param.grid.inner.backImgName || [];

      // Outer grids
      this.outer = { "left": {}, "top": {}, "right": {}, "bottom": {} };
      this.outer.left.x = (param.grid.outer && param.grid.outer.left && param.grid.outer.left.x) || this.x;
      this.outer.left.y = (param.grid.outer && param.grid.outer.left && param.grid.outer.left.y) || this.inner.y;
      this.outer.left.width = (param.grid.outer && param.grid.outer.left && param.grid.outer.left.width) || this.width/(this.inner.nosCol + 2);
      this.outer.left.height = (param.grid.outer && param.grid.outer.left && param.grid.outer.left.height) || this.inner.height;
      this.outer.left.cells = (param.grid.outer && param.grid.outer.left && param.grid.outer.left.cells) || [];
      // Positioning of top outer grid
      this.outer.top.x = (param.grid.outer && param.grid.outer.top && param.grid.outer.top.x) || this.inner.x;
      this.outer.top.y = (param.grid.outer && param.grid.outer.top && param.grid.outer.top.y) || this.y;
      this.outer.top.width = (param.grid.outer && param.grid.outer.top && param.grid.outer.top.width) || this.inner.width;
      this.outer.top.height = (param.grid.outer && param.grid.outer.top && param.grid.outer.top.height) || this.height/(this.inner.nosRow + 2);
      this.outer.top.cells = (param.grid.outer && param.grid.outer.top && param.grid.outer.top.cells) || [];
      // Positioning of right outer grid
      this.outer.right.x = (param.grid.outer && param.grid.outer.right && param.grid.outer.right.x) || this.inner.x + this.inner.width;
      this.outer.right.y = (param.grid.outer && param.grid.outer.right && param.grid.outer.right.y) || this.inner.y;
      this.outer.right.width = (param.grid.outer && param.grid.outer.right && param.grid.outer.right.width) || this.width/(this.inner.nosCol + 2);
      this.outer.right.height = (param.grid.outer && param.grid.outer.right && param.grid.outer.right.height) || this.inner.height;
      this.outer.right.cells = (param.grid.outer && param.grid.outer.right && param.grid.outer.right.cells) || [];
      // Positioning of bottom outer grid
      this.outer.bottom.x = (param.grid.outer && param.grid.outer.bottom && param.grid.outer.bottom.x) || this.inner.x;
      this.outer.bottom.y = (param.grid.outer && param.grid.outer.bottom && param.grid.outer.bottom.y) || this.inner.y + this.inner.height;
      this.outer.bottom.width = (param.grid.outer && param.grid.outer.bottom && param.grid.outer.bottom.width) || this.inner.width;
      this.outer.bottom.height = (param.grid.outer && param.grid.outer.bottom && param.grid.outer.bottom.height) || this.height/(this.inner.nosRow + 2);
      this.outer.bottom.cells = (param.grid.outer && param.grid.outer.bottom && param.grid.outer.bottom.cells) || [];

      this.param = {};
      this.param.prevEditMode = (param.grid.param && param.grid.param.prevEditMode) || null;
      this.param.editMode = (param.grid.param && param.grid.param.editMode) || "pencil";
      this.param.cursorType = (param.grid.param && param.grid.param.cursorType) || "arrow";
      this.param.leftInt = (param.grid.param && param.grid.param.leftInt) || 0;
      this.param.pHeadInt = (param.grid.param && param.grid.param.pHeadInt) || 0; // Obsolete?
      // this.param.topMnn = (param.grid.param && param.grid.param.topMnn) || 30
      this.param.pcs = (param.grid.param && param.grid.param.pcs) || [0, 2, 4, 5, 7, 9];
      this.param.mnns = this.get_mnns(this.param.pcs, param.range);
      this.param.topMnn = this.param.mnns.length - 1;
      console.log("this.param.mnns:", this.param.mnns);
      this.param.gran = param.gran;

      this.inner.oblongs = this.comp_obj2oblongs(compObj);
      console.log("this.inner.oblongs:", this.inner.oblongs);
      // this.cycle_logos()

      // Construct inner grid.
      for (let i = 0; i < this.inner.nosRow; i++){
        this.inner.cells[i] = [];
        for (let j = 0; j < this.inner.nosCol; j++){
          this.inner.cells[i][j] = new Cell(
            true, i, j, this.inner.nosRow, this.inner.nosCol,
            this.inner.x, this.inner.y, this.inner.width, this.inner.height
          );
        }
      }
      // Construct outer grids.
      for (let i = 0; i < this.inner.nosRow; i++){
        if (i == 0){
          if (this.param.printConsoleLogs) { console.log("this.outer.left.x:", this.outer.left.x); }
        }
        this.outer.left.cells[i] = new Cell(
          false, i, 0, this.inner.nosRow, 1,
          this.outer.left.x, this.outer.left.y, this.outer.left.width, this.outer.left.height
        );
        this.outer.right.cells[i] = new Cell(
          false, i, 0, this.inner.nosRow, 1,
          this.outer.right.x, this.outer.right.y, this.outer.right.width, this.outer.right.height
        );
      }
      for (let j = 0; j < this.inner.nosCol; j++){
        this.outer.top.cells[j] = new Cell(
          false, 0, j, 1, this.inner.nosCol,
          this.outer.top.x, this.outer.top.y, this.outer.top.width, this.outer.top.height
        );
        this.outer.bottom.cells[j] = new Cell(
          false, 0, j, 1, this.inner.nosCol,
          this.outer.bottom.x, this.outer.bottom.y, this.outer.bottom.width, this.outer.bottom.height
        );
      }

    }


    comp_obj2oblongs(c){
      const self = this;
      // Dissociated granularity and zoom, so forcing this to 1 for now.
      // const gFloat = 1
      const gFloat = self.string_fraction2decimal(self.param.gran.value);
      if (self.param.printConsoleLogs){
        console.log(
          "gFloat*(self.param.leftInt + self.inner.nosCol:",
          gFloat*(self.param.leftInt + self.inner.nosCol)
        );
      }
      if (self.param.printConsoleLogs) {
        console.log("c.notes before filtering:", c.notes);
      }
      console.log("self.param.topMnn:", self.param.topMnn);
      console.log("self.inner.nosRow:", self.inner.nosRow);
      console.log("mnns[t]:", self.param.mnns[self.param.topMnn]);
      console.log("mnns[t - nrow]:", self.param.mnns[self.param.topMnn - self.inner.nosRow + 1]);
      const notes = c.notes.filter(function(n){
        return n.stampDelete == null &&
        n.ontime < gFloat*(self.param.leftInt + self.inner.nosCol) &&
        n.ontime + n.duration > gFloat*self.param.leftInt &&
        self.param.mnns.indexOf(n.MNN) >= 0 &&
        n.MNN <= self.param.mnns[self.param.topMnn] &&
        n.MNN >= self.param.mnns[self.param.topMnn - self.inner.nosRow + 1]
        // n.MNN <= t && n.MNN >= t - nrow
      });
      // if (prm.printConsoleLogs){
        console.log("notes:", notes);
      // }
      let oblongs = notes.map(function(n){
        return new Oblong(
          self.inner.oblongImg[0], self.inner.oblongImg[1],
          self.inner.oblongImg[2], false,
          self.param.topMnn - self.param.mnns.indexOf(n.MNN),
          n.ontime/gFloat - self.param.leftInt,
          // Math.round(n.ontime/gFloat - l),
          n.duration/gFloat - self.param.leftInt - 1,
          // Math.round((n.ontime + n.duration)/gFloat - l - 1),
          n.id, self.inner
        )
      });
      if (self.inner.selectedOblong !== null){
        console.log("self.inner.selectedOblong.idNote:", self.inner.selectedOblong.idNote);
        let idxHighlight = notes.findIndex(function(n){
          return n.id == self.inner.selectedOblong.idNote
        });
        console.log("idxHighlight:", idxHighlight);
        if (idxHighlight >= 0){
          oblongs[idxHighlight].highlight = true;
        }
      }
      return oblongs

    }


    cycle_logos(){
      const self = this;
      console.log("self:", self);
      setInterval(function(){
        self.inner.currBackImg = mu.choose_one(self.inner.backImg);
        self.draw();
      }, 2000);
    }


    draw(recalculateDimensions){
      const self = this;
      const gFloat = self.string_fraction2decimal(self.param.gran.value);
      p.fill(230);
      p.noStroke();
      p.rectMode(p.CORNER);
      p.rect(this.x, this.y, this.width, this.height);

      // Logo behind the cells.
      if (self.inner.currBackImg !== null){
        p.imageMode(p.CENTER);
        p.tint(255, 50);
        let imgHeight = 280;
        let imgWidth = self.inner.currBackImg.width*280/self.inner.currBackImg.height;
        if (imgWidth > 600){
          imgWidth = 600;
          imgHeight = self.inner.currBackImg.height*imgWidth/self.inner.currBackImg.width;
        }
        p.image(
          self.inner.currBackImg, self.inner.x + self.inner.width/2,
          self.inner.y + self.inner.height/2, imgWidth, imgHeight);
        p.noTint();
      }


      // Draw inner grid.
      for (let i = 0; i < self.inner.nosRow; i++){
        for (let j = 0; j < self.inner.nosCol; j++){
          if (recalculateDimensions){
            self.inner.cells[i][j].draw({
              "gridX": self.inner.x,
              "gridY": self.inner.y,
              "gridWidth": self.inner.width,
              "gridHeight": self.inner.height
            }, false, self.param.mnns, self.param.topMnn);
          }
          else {
            self.inner.cells[i][j].draw(null, false, self.param.mnns, self.param.topMnn);
          }
        }
      }
      // Draw outer grids.
      self.outer.left.cells.forEach(function(c){
        c.draw({
          "gridX": self.outer.left.x,
          "gridY": self.outer.left.y,
          "gridWidth": self.outer.left.width,
          "gridHeight": self.outer.left.height
        });
        c.add_text("pitch", self.param.topMnn, null, self.param.mnns);
      });
      self.outer.top.cells.forEach(function(c){
        c.draw({
          "gridX": self.outer.top.x,
          "gridY": self.outer.top.y,
          "gridWidth": self.outer.top.width,
          "gridHeight": self.outer.top.height
        });
        c.add_text("ontime", self.param.leftInt, gFloat);
      });
      self.outer.right.cells.forEach(function(c){
        c.draw({
          "gridX": self.outer.right.x,
          "gridY": self.outer.right.y,
          "gridWidth": self.outer.right.width,
          "gridHeight": self.outer.right.height
        });
        c.add_text("pitch", self.param.topMnn, null, self.param.mnns);
      });
      self.outer.bottom.cells.forEach(function(c){
        c.draw({
          "gridX": self.outer.bottom.x,
          "gridY": self.outer.bottom.y,
          "gridWidth": self.outer.bottom.width,
          "gridHeight": self.outer.bottom.height
        });
        c.add_text("ontime", self.param.leftInt, gFloat);
      });
      // Draw oblongs.
      p.imageMode(p.CORNER);
      self.inner.oblongs.forEach(function(o){
        o.draw(recalculateDimensions, self.inner);
      });
    }


    get_mnns(pitchClasses, mnnRange){
      // console.log("pitchClasses:", pitchClasses)
      // console.log("mnnRange:", mnnRange)
      const minMod12 = mnnRange[0] % 12;
      // console.log("minMod12:", minMod12)
      // Find appropriate beginning MIDI note number, given the pitch classes
      // we're working with.
      let ipc = 0;
      while (ipc < pitchClasses.length && minMod12 > pitchClasses[ipc]){
        ipc++;
      }
      console.log("ipc:", ipc);
      // Find appropriate ending MIDI note number, given the pitch classes we're
      // working with.
      const maxMod12 = mnnRange[1] % 12;
      let jpc = 0;
      while (jpc < pitchClasses.length && maxMod12 > pitchClasses[jpc]){
        jpc++;
      }
      console.log("jpc:", jpc);
      // Generate the MIDI note numbers.
      let allMnns = [mnnRange[0]];
      let imnn = 0;
      let octaveIncrement = Math.floor(mnnRange[0]/12);
      while (allMnns[imnn] < mnnRange[1]){
        ipc++, imnn++;
        if (ipc == pitchClasses.length){
          ipc = 0;
          octaveIncrement++;
        }
        allMnns.push(12*octaveIncrement + pitchClasses[ipc]);
      }
      // console.log("allMnns:", allMnns)
      return allMnns
    }


    touch_check(touchType, theSound){
      const self = this;
      // Check if a select submenu is showing?
      switch (touchType){
        case "touchStarted":
        // Check if the touch is outside the grid.
        // 9.3.2020. I think it might be better to replace this with innerGrid...
        if (
          p.mouseX < self.x || p.mouseX > self.x + self.width ||
          p.mouseY < self.y || p.mouseY > self.y + self.height
        ){
          return
        }

        // Move on to checking the grid.
        let rowCol;
        if (self.param.editMode == "pencil"){
          // Check inner grid cells.
          let i = 0;
          while (i < self.inner.nosRow && rowCol == undefined){
            let j = 0;
            while (j < self.inner.nosCol && rowCol == undefined){
              rowCol = self.inner.cells[i][j].touch_check();
              j++;
            }
            i++;
          }
          // console.log("rowCol:", rowCol)
          // Check to avoid introducing polyphony.
          const polyphony = self.inner.oblongs.find(function(o){
            return rowCol.colNo >= o.colNo &&
            rowCol.colNo <= o.colNo + o.extraCols
          });
          // Check to avoid drawing a duplicate.
          const duplicate = self.inner.oblongs.find(function(o){
            return o.rowNo == rowCol.rowNo &&
            o.colNo == rowCol.colNo
          });
          if (
            rowCol !== undefined &&
            duplicate == undefined &&
            polyphony == undefined
          ){
            let oblong = new Oblong(
              self.inner.oblongImg[0], self.inner.oblongImg[1],
              self.inner.oblongImg[2], true, rowCol.rowNo, rowCol.colNo,
              null, null, self.inner
            );
            oblong.draw();
            self.inner.oblongs.push(oblong);
          }
        }
        break
        case "touchMoved":
        if (self.param.editMode == "pencil"){
          // Get the oblong that's being drawn.
          const oblong = self.inner.oblongs.find(function(o){
            return o.beingDrawn
          });
          // console.log("oblong:", oblong)
          if (oblong !== undefined){
            oblong.widen(touchType, self);
          }
        }
        break
        case "touchEnded":
        if (self.param.editMode == "pencil"){
          // Get the oblong that's being drawn.
          const oblong = self.inner.oblongs.find(function(o){ return o.beingDrawn });
          // console.log("oblong:", oblong)
          if (oblong !== undefined){
            oblong.widen(touchType, self);
            oblong.toggle_being_drawn();
          }
        }
        else if (self.param.editMode == "rubber"){
          if (
            p.mouseX < self.inner.x || p.mouseX > self.inner.x + self.inner.width ||
            p.mouseY < self.inner.y || p.mouseY > self.inner.y + self.inner.height
          ){
            return
          }
          // Check oblongs.
          const relIdx = self.inner.oblongs.findIndex(function(o){
            return o.touch_check()
          });
          // console.log("relIdx:", relIdx)
          if (relIdx >= 0){
            // console.log("self.inner.oblongs[relIdx]:", self.inner.oblongs[relIdx])
            // Alter stampDelete of associated note and remove oblong.
            let relNote = compObj.notes.find(function(n){
              return n.id == self.inner.oblongs[relIdx].idNote
            });
            if (relNote !== undefined){
              relNote.stampDelete = Date.now();
            }
            else {
              console.log("Shouldn't get here, but I have noticed it happen for oblongs created during playback, when the snap doesn't seem to resolve.");
            }
            self.inner.oblongs.splice(relIdx, 1);
            // Redraw. Could be constrained to redrawing a single row...
            self.draw();
            theSound.schedule_events(compObj, prodObj, self);
          }


        }
        else if (self.param.editMode == "cursor"){
          if (
            p.mouseX < self.inner.x || p.mouseX > self.inner.x + self.inner.width ||
            p.mouseY < self.inner.y || p.mouseY > self.inner.y + self.inner.height
          ){
            return
          }
          // Check oblongs.
          const relIdx = self.inner.oblongs.findIndex(function(o){
            return o.touch_check()
          });
          console.log("relIdx from cursor editing:", relIdx);
          if (relIdx >= 0){
            if (self.inner.selectedOblong.idNote == self.inner.oblongs[relIdx].idNote){
              // Clicked on the already-highlighted oblong. Change it's duration.
              theSound.check_and_implement_edit(compObj, "shorten", self);
            }
            else {
              // Change which oblong is highlighted.
              if (self.inner.selectedOblong !== null){
                self.inner.selectedOblong.toggle_highlight();
              }
              self.inner.selectedOblong = self.inner.oblongs[relIdx];
              self.inner.selectedOblong.toggle_highlight();
            }
            self.draw();
            // draw_components()
          }
        }
        break
        default:
        console.log("Shouldn't get to default in this switch!");
      }

    }


    string_fraction2decimal(str){
      let ans;
      if (str.indexOf("/") >= 0){
        let split = str.split("/");
        ans = split[0]/split[1];
      }
      else {
        ans = parseInt(str);
      }
      return ans
    }


  }

  /**
   * @file Welcome to the API for MAIA GUI!
   *
   * MAIA GUI is a JavaScript package used by Music Artificial Intelligence
   * Algorithms, Inc. in various applications that we have produced or are
   * developing currently.
   *
   * @version 0.0.0
   * @author Tom Collins and Christian Coulon
   * @copyright 2021
   *
   */
  // import {
  //   fifth_steps_mode as fifth_steps_mode_default,
  //   aarden_key_profiles as aarden_key_profiles_default,
  //   krumhansl_and_kessler_key_profiles as krumhansl_and_kessler_key_profiles_default
  // } from './util_key'


  // const Button = Button;
  // const Buttons = Buttons;
  // const EditButtons = EditButtons;
  // const TransportButtons = TransportButtons;
  // const GranularityButtons = GranularityButtons;
  // const NavigationButtons = NavigationButtons;
  // const EnvelopeButtons = EnvelopeButtons;
  // const Cell = Cell;
  // const Envelope = Envelope;
  // const EnvelopeNode = EnvelopeNode;
  // const Oblong = Oblong;
  // const Help = Help;
  // const Dial = Dial;
  // const Grid = Grid;


  var maiaGui = {
    Button: Button,
    Buttons: Buttons,
    EditButtons: EditButtons,
    TransportButtons: TransportButtons,
    GranularityButtons: GranularityButtons,
    NavigationButtons: NavigationButtons,
    EnvelopeButtons: EnvelopeButtons,
    Cell: Cell,
    Envelope: Envelope,
    EnvelopeNode: EnvelopeNode,
    Oblong: Oblong,
    Help: Help,
    Dial: Dial,
    Grid: Grid,

  };

  return maiaGui;

}());

    
  }
  
  
  pair_sound_with_mnn(soundParam, mnn){
    console.log("Object.keys(propDefaults):", Object.keys(propDefaults))
    compObj.notes.filter(function(n){
      return n.MNN === mnn
    })
    .forEach(function(n, idx){
      // Old where these chosen at random.
      // const param = { "url": soundParam.url }
      // Object.keys(propDefaults).forEach(function(k){
      //   param[k] = mu.choose_one(propDefaults[k].values)
      // })
      const panner = new Tone.Panner(soundParam["pan"])
      const gainNode = new Tone.Gain(0).toDestination()
      panner.connect(gainNode)
      
      n.gp = {
        "player": new Tone.GrainPlayer(
          soundParam.url,
          function(){
            console.log("Loaded " + idx + ".")
            
            Object.keys(propDefaults)
              .forEach(function(k){
              if (propDefaults[k].useSet){
                const useSet = {}
                useSet[k] = soundParam[k]
                n.gp.player.set(useSet)
              }
            })
            
            n.gp.player.connect(panner)
            
          }
        ),
        "panner": panner,
        "gainNode": gainNode,
        "param": JSON.parse(JSON.stringify(soundParam))
      }
      
    })
    console.log("compObj:", compObj)
  }
}

      
const myClient = new Client()


let compObj = {
  "notes": [
    {
      "id": "a",
      "ontime": 1/3,
      "time": 1.15,
      "pitch": "C2",
      "MNN": 36,
      "MPN": 46,
      "duration": 1,
      // "duration": 7,
      "durSec": 0.65,
      "staffNo": 0,
      "velocity": 0.86
    },
    {
      "id": "aa",
      "ontime": 3/2,
      "time": 1.85,
      "pitch": "C2",
      "MNN": 36,
      "MPN": 46,
      "duration": 1/2,
      "durSec": 0.3,
      "staffNo": 0,
      "velocity": 0.82
    },
    {
      "id": "ba",
      "ontime": 2,
      "time": 2.2,
      "pitch": "C#2",
      "MNN": 37,
      "MPN": 46,
      "duration": 1/2,
      "durSec": 0.25,
      "staffNo": 0,
      "velocity": 0.83
    },
    {
      "id": "c4x",
      "ontime": 5/2,
      "time": 2.55,
      "pitch": "D2",
      "MNN": 38,
      "MPN": 47,
      "duration": 1/4,
      "durSec": 0.12,
      "staffNo": 0,
      "velocity": 0.81
    },
    {
      "id": "aaq",
      "ontime": 11/4,
      "time": 2.72,
      "pitch": "C2",
      "MNN": 36,
      "MPN": 46,
      "duration": 1/4,
      "durSec": 0.13,
      "staffNo": 0,
      "velocity": 0.82
    },
    {
      "id": "oei",
      "ontime": 3,
      "time": 2.9,
      "pitch": "F#2",
      "MNN": 42,
      "MPN": 52,
      "duration": 1/2,
      "durSec": 0.3,
      "staffNo": 0,
      "velocity": 0.79
    },
    {
      "id": "5fd",
      "ontime": 7/2,
      "time": 3.25,
      "pitch": "F#2",
      "MNN": 42,
      "MPN": 52,
      "duration": 1,
      "durSec": 0.67,
      "staffNo": 0,
      "velocity": 0.83
    },
    {
      "id": "ent",
      "ontime": 4,
      "time": 3.62,
      "pitch": "D2",
      "MNN": 38,
      "MPN": 47,
      "duration": 2,
      "durSec": 1,
      "staffNo": 1,
      "velocity": 0.62
    },
    {
      "id": "2f3",
      "ontime": 4,
      "time": 3.62,
      "pitch": "D2",
      "MNN": 38,
      "MPN": 47,
      "duration": 2,
      "durSec": 1,
      "staffNo": 1,
      "velocity": 0.52
    },
    {
      "id": "776",
      "ontime": 9/2,
      "time": 4,
      "pitch": "C2",
      "MNN": 36,
      "MPN": 46,
      "duration": 1,
      "durSec": 0.6,
      "staffNo": 0,
      "velocity": 0.76
    }
  ]
}








let mnnsIn = []
let mnnsOut

// For testing purposes.
// mnnsOut = [60, 59, 57, 55, 53, 52, 50, 48]
// document.getElementById("genMidi")
// .removeAttribute("disabled")

// Send off MIDI note numbers for analysis and get generated MIDI note numbers back.
function generate_mnns(){
  console.log("Initiating MIDI note generation!")
  
  const upData = { "mnns": mnnsIn }
  fetch("/genMnns", {
    method: "POST",
    body: JSON.stringify(upData),
    headers: { "Content-Type": "application/json" }
  })
  .then(function(res){
    return res.json()
  })
  .then(function(downData){
    console.log("downData:", downData)
    mnnsOut = downData.mnns
    // document.getElementById("playBtn")
    // .removeAttribute("disabled")
  })
}


function get_comp_obj(points, name = "blah"){
  const f = [0, 1/8, 1/4, 1/3, 3/8, 1/2, 5/8, 2/3, 3/4, 7/8, 1]
  const timeSigs = [
    { "barNo": 1, "topNo": 4, "bottomNo": 4, "ontime": 0 }
  ]
  
  const fsm = mu.fifth_steps_mode(points, mu.krumhansl_and_kessler_key_profiles);
  console.log("fsm:", fsm);
  points.forEach(function(p){
    p.splice(
      2, 0,
      mu.guess_morphetic(
        p[1], fsm[2], fsm[3])
    )
  })
  let comp = note_point_set2comp_obj(
    points, timeSigs, true, f
  )
  console.log("comp.notes.length:", comp.notes.length)
  comp["id"] = name
  comp["name"] = name
  comp["composers"] = [{"id": "default_composer", "name": "none", "displayName": "None"}]
  return comp
}


function get_points(aMidi, anacrusis){
  let points = []
  aMidi.tracks.forEach(function(track){
    track.notes.forEach(function(n){
      points.push([
        n.ticks/aMidi.header.ppq - anacrusis,
        n.midi,
        n.durationTicks/aMidi.header.ppq,
        track.channel,
        Math.round(1000*n.velocity)/1000
      ])
    })
  })
  return mu.sort_rows(points)[0]
}


function note_point_set2comp_obj(
    ps, timeSigs = [{"barNo": 1, "topNo": 4, "bottomNo": 4, "ontime": 0}],
    isPerc = false, f = mu.farey(4),
    onIdx = 0, mnnIdx = 1, durIdx = 3, chanIdx = 4, velIdx = 5
  ){
    const comp = {}
    let notes = []
    let maxInd
    // Split up MIDI notes by channel number.
    const unqChan = []
    const psByChan = []
    ps.map(function(n){
      if (unqChan.indexOf(n[chanIdx]) === -1){
        unqChan.push(n[chanIdx])
        psByChan[n[chanIdx]] = [n]
      }
      else {
        psByChan[n[chanIdx]].push(n)
      }
      return
    })
    // console.log("unqChan:", unqChan);
    // console.log("psByChan:", psByChan);
    let numTracks = 0
    comp["layer"] = []
    unqChan.map(function(track, ind){
      numTracks++
      comp.layer.push({ staffNo: track })
      return
    })
    // console.log("comp.layer:", comp.layer);
    // console.log("numTracks:", numTracks);
    if (numTracks === 0){
      console.log("No tracks found in this MIDI file.")
      return
    }

    comp["layer"] = comp["layer"].map(function(track, layerNum){
      const layer = {}
      if (track == 10){
        layer["idInstrument"] = "edm_drum_kit"
      }
      else {
        layer["idInstrument"] = "acoustic_grand_piano"
      }
      // layer["idInstrument"] = assign_instrument_basic(track)
      // This won"t work because we"re no longer importing from MIDI.
      // console.log("track.instrumentNumber:", track.instrumentNumber);
      // layer["idInstrument"] = an.assign_instrument_basic(track.instrumentNumber)
      layer["staffNo"] = layerNum
      layer["timestampLastUsed"] = ""
      layer["vexflow"] = { "name": "", "abbreviation": "", "staffOrderNo": layerNum }
      // This won't work because we're no longer importing from MIDI.
      // layer["vexflow"] = { "name": track.name || "", "abbreviation": "", "staffOrderNo": layerNum }
      if (psByChan[track.staffNo] !== undefined){
        // Get the track.notes and quantise them.
        var ps2 = psByChan[track.staffNo].filter(function(note){
          // Get rid of quiet notes.
          return note[velIdx] > 0.05
        })
        // .map(function(note){
        //   return [
        //     note[0],
        //     note[1],
        //     note[2],
        //     note[3],
        //     note[4]
        //   ];
        // })
        .filter(function(p){ // Gets rid of really low/high notes.
          return p[mnnIdx] >= 21 && p[mnnIdx] <= 108;
        });
        // console.log("unquantised ps2.slice(0, 3):", ps2.slice(0, 3))
        if (f !== null){
          ps2 = mu.farey_quantise(ps2, f, [onIdx, durIdx])
        }
        // console.log("quantised ps2.slice(0, 3):", ps2.slice(0, 3))
        notes = notes.concat(ps2.map(function(p){
          // console.log("note:", note);
          const compNote = {}
          compNote["id"] = uuidv4()
          compNote["ontime"] = p[onIdx]
          if (p[durIdx] > 8){
            compNote["duration"] = 8
            // console.log("Long duration corrected.")
          }
          else {
            compNote["duration"] = p[durIdx]
          }
          compNote["offtime"] = compNote.ontime + compNote.duration
          let barBeat = mu.bar_and_beat_number_of_ontime(compNote.ontime, timeSigs)
          compNote["barOn"] = barBeat[0]
          compNote["beatOn"] = barBeat[1]
          barBeat = mu.bar_and_beat_number_of_ontime(compNote.offtime, timeSigs)
          compNote["barOff"] = barBeat[0]
          compNote["beatOff"] = barBeat[1]
          // compNote["pitch"] = note.name
          compNote["MNN"] = p[mnnIdx]
          // compNote["MPN"] = 0
          compNote["staffNo"] = p[chanIdx]
          compNote["tonejs"] = {
            "volume": p[velIdx] // Math.round(100*p[velIdx]/127)/100
          }
          compNote["voiceNo"] = 0
          // compNote["isPerc"] = true
          return compNote
        }))
        // console.log("notes.slice(0, 10):", notes.slice(0, 10));
      }
      return layer
    })
    // console.log("notes.length:", notes.length);

    let keySig
    if (!isPerc){
      keySig = mu.fifth_steps_mode(ps, mu.krumhansl_and_kessler_key_profiles)
    }
    else {
      keySig = ["C major", 1, 0, 0]
    }
    comp["keySignatures"] = [{
      "barNo": 1,
      "keyName": keySig[0],
      "fifthSteps": keySig[2],
      "mode": keySig[3],
      "ontime": 0
    }]
    // console.log("keySig:", keySig);
    comp["timeSignatures"] = timeSigs
    // Guess note names.
    notes.forEach(function (note) {
      note["MPN"] = mu.guess_morphetic(note.MNN, keySig[2], keySig[3])
      note["pitch"] = mu.midi_note_morphetic_pair2pitch_and_octave(note.MNN, note.MPN)
    })
    comp["notes"] = notes.sort(mu.sort_points_asc);
    // comp["sequencing"] = [{"ontime": 0, "offtime": 16, "repetitionNo": 1}]
    comp["tempi"] = [{"barNo": 1, "ontime": 0, "bpm": 120, "tempo": ""}]
    // comp["tempi"] = [{"barNo": 1, "ontime": 0, "bpm": midi.header.bpm, "tempo": ""}]
    return comp;
  }
